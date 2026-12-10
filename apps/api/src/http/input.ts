import type { Context } from "hono";
import type { z } from "zod";
import { ValidationError } from "../shared/errors.ts";

// 1行の項目。OpenAPI の「共通の約束」で、前後の空白を除いて保存すると決めたもの
const singleLineFields = new Set([
  "title",
  "description",
  "username",
  "tagList",
]);

/** リクエストボディを JSON として読む。読めなければ、キーが body の ValidationError を投げる。 */
export async function readJsonBody(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw new ValidationError({ body: ["is invalid"] });
  }
}

/**
 * リクエストの入力を、OpenAPI から生成したスキーマで検証する。検証の前に、文字列の前後の空白の扱い（OpenAPI の「共通の約束」）をそろえる。
 * 誤りがあれば、項目名をキーにした ValidationError を投げる。
 */
export function parseInput<T extends z.ZodType>(
  schema: T,
  input: unknown,
): z.output<T> {
  const errors = new Map<string, Set<string>>();
  const add = (key: string, message: string) =>
    (errors.get(key) ?? errors.set(key, new Set()).get(key)!).add(message);

  const blank = new Set<string>();
  const normalized = normalize(input, undefined, (key) => {
    blank.add(key);
    add(key, "can't be blank");
  });
  const result = schema.safeParse(normalized);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = lastKey(issue.path);
      // 空の項目には、ほかの誤りを重ねない（空のクエリの値は、数に変えると 0 になり範囲の誤りも出る）
      if (blank.has(key)) continue;
      add(key, messageOf(issue, valueAt(normalized, issue.path)));
    }
  }
  if (errors.size > 0) {
    throw new ValidationError(
      Object.fromEntries([...errors].map(([key, set]) => [key, [...set]])),
    );
  }
  return result.data!;
}

function normalize(
  value: unknown,
  key: string | undefined,
  onBlank: (key: string) => void,
): unknown {
  if (typeof value === "string") {
    if (key === undefined) return value;
    const trimmed = value.trim();
    if (trimmed === "") onBlank(key);
    return singleLineFields.has(key) ? trimmed : value;
  }
  if (Array.isArray(value))
    return value.map((item) => normalize(item, key, onBlank));
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, normalize(v, k, onBlank)]),
    );
  }
  return value;
}

function lastKey(path: readonly PropertyKey[]): string {
  const key = path.findLast((segment) => typeof segment === "string");
  return key ?? "body";
}

function valueAt(value: unknown, path: readonly PropertyKey[]): unknown {
  return path.reduce<unknown>(
    (node, segment) =>
      typeof node === "object" && node !== null
        ? (node as Record<PropertyKey, unknown>)[segment]
        : undefined,
    value,
  );
}

function messageOf(issue: z.core.$ZodIssue, value: unknown): string {
  // 長さと件数の上限だけを is too long にし、数の範囲の外れは is invalid にする（OpenAPI の GenericError）
  if (
    issue.code === "too_big" &&
    (issue.origin === "string" || issue.origin === "array")
  ) {
    return "is too long";
  }
  if (value === undefined) return "can't be blank";
  return "is invalid";
}
