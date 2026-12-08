// 応答を OpenAPI（packages/api-contract/openapi.yml）と照合する。契約テストのクライアント（client.ts）が、すべての応答に使う。
// 生成した Zod ではなく openapi.yml そのものと照合する。生成の道具の誤りに引きずられないため（ADR-0018）
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { parse } from "yaml";

const spec = parse(
  readFileSync(
    new URL("../../../../packages/api-contract/openapi.yml", import.meta.url),
    "utf8",
  ),
);

// パスは servers の url（/api）からの相対で書いてある
const basePath: string = spec.servers[0].url;

// OpenAPI の文書全体を1つのスキーマとして登録し、その中を JSON Pointer で指して照合する。
// description や example のような、JSON Schema にないキーワードは無視する（strict: false）
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats.default(ajv);
ajv.addSchema(spec, "openapi");

interface Operation {
  template: string;
  pattern: RegExp;
  pointer: string;
}

const operations: Record<string, Operation[]> = {};
for (const [template, item] of Object.entries<Record<string, unknown>>(
  spec.paths,
)) {
  const pattern = new RegExp(`^${template.replace(/\{[^}]+\}/g, "[^/]+")}$`);
  for (const method of Object.keys(item)) {
    (operations[method.toUpperCase()] ??= []).push({
      template,
      pattern,
      pointer: `/paths/${escape(template)}/${method}`,
    });
  }
}
// /articles/feed を /articles/{slug} より先に当てはめるように、引数の少ないパスを先にする
for (const list of Object.values(operations)) {
  list.sort((a, b) => params(a.template) - params(b.template));
}

function params(template: string): number {
  return template.split("{").length - 1;
}

// JSON Pointer の1つの区切りに入れる
function escape(token: string): string {
  return token.replaceAll("~", "~0").replaceAll("/", "~1");
}

function resolve(pointer: string): unknown {
  return pointer
    .split("/")
    .slice(1)
    .reduce<unknown>(
      (node, token) =>
        (node as Record<string, unknown>)[
          token.replaceAll("~1", "/").replaceAll("~0", "~")
        ],
      spec,
    );
}

// $ref をたどり、たどった先の JSON Pointer を返す
function follow(pointer: string): string {
  const ref = (resolve(pointer) as { $ref?: string }).$ref;
  return ref === undefined ? pointer : follow(ref.slice(1));
}

export interface RequestLine {
  method: string;
  // /api から始まるパス。クエリを含んでよい
  path: string;
}

// 応答が、OpenAPI のその操作に書いたステータス、Content-Type、本文のスキーマに合っていなければ例外を投げる。
// 本文を読むので、呼び出し側で本文を使うなら clone() したものを渡す
export async function assertMatchesOpenApi(
  request: RequestLine,
  response: Response,
): Promise<void> {
  const method = request.method.toUpperCase();
  const pathname = new URL(request.path, "http://localhost").pathname;
  const label = `${method} ${pathname}`;

  const operation = pathname.startsWith(basePath)
    ? operations[method]?.find((op) =>
        op.pattern.test(pathname.slice(basePath.length)),
      )
    : undefined;
  if (operation === undefined) {
    throw new Error(`${label}: OpenAPI にない操作`);
  }

  const status = String(response.status);
  const responses = resolve(`${operation.pointer}/responses`) as Record<
    string,
    unknown
  >;
  if (!(status in responses)) {
    throw new Error(
      `${label}: ステータス ${status} は OpenAPI に書いていない（${Object.keys(responses).join(", ")}）`,
    );
  }
  const responsePointer = follow(`${operation.pointer}/responses/${status}`);
  const content = (resolve(responsePointer) as { content?: object }).content;

  const body = await response.text();
  if (content === undefined || Object.keys(content).length === 0) {
    if (body !== "") {
      throw new Error(`${label} ${status}: 本文がないはずの応答に本文がある`);
    }
    return;
  }

  const mediaType = response.headers.get("content-type")?.split(";")[0];
  if (mediaType === undefined || !(mediaType in content)) {
    throw new Error(
      `${label} ${status}: Content-Type ${mediaType} は OpenAPI に書いていない（${Object.keys(content).join(", ")}）`,
    );
  }
  const schemaPointer = `${responsePointer}/content/${escape(mediaType)}/schema`;
  const validate = ajv.getSchema(`openapi#${schemaPointer}`);
  if (validate === undefined) {
    throw new Error(`${label} ${status}: スキーマ ${schemaPointer} がない`);
  }
  if (!validate(JSON.parse(body))) {
    throw new Error(
      `${label} ${status}: 本文が OpenAPI のスキーマと違う: ${ajv.errorsText(validate.errors)}\n${body}`,
    );
  }
}
