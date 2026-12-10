import { rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { generate as orval } from "orval";

/** 生成物の置き場所。手で書き換えず、just gen で出し直す。zod は api の入力の検証に、fetch は web の API の呼び出しに使う。 */
export interface OutDirs {
  zod: string;
  fetch: string;
}

export const outDirs: OutDirs = {
  zod: fileURLToPath(new URL("../src/generated/", import.meta.url)),
  fetch: fileURLToPath(
    new URL("../../../apps/web/src/api/client/generated/", import.meta.url),
  ),
};
const specPath = fileURLToPath(new URL("../openapi.yml", import.meta.url));

/** fetch の生成物が呼ぶ差し替え口（apiFetch）のファイル。生成物の1つ上に置く。 */
export function fetchMutatorPath(fetchDir: string): string {
  return join(fetchDir, "..", "api-fetch.ts");
}

/** OpenAPI から Zod のスキーマと fetch の関数を生成する。前の生成物は消してから出し直す。 */
export async function generate(options: {
  input: string;
  outDirs: OutDirs;
}): Promise<void> {
  const { zod, fetch } = options.outDirs;
  await rm(zod, { recursive: true, force: true });
  await rm(fetch, { recursive: true, force: true });

  await orval({
    input: { target: options.input },
    output: {
      target: join(zod, "zod.ts"),
      client: "zod",
      mode: "single",
      // HTTP のクエリの値は文字列で届くので、数のクエリは検証の前に数に変える
      override: { zod: { coerce: { query: ["number"] } } },
    },
  });

  await orval({
    input: { target: options.input },
    output: {
      target: join(fetch, "endpoints.ts"),
      client: "fetch",
      mode: "single",
      // OpenAPI の servers（/api）をパスの前に付ける
      baseUrl: { getBaseUrlFromSpecification: true },
      // 既定ではパスの引数をそのまま埋め込むので、/ や ? を含むユーザー名で別のパスを呼んでしまう
      urlEncodeParameters: true,
      override: {
        mutator: { path: fetchMutatorPath(fetch), name: "apiFetch" },
        // 失敗は apiFetch が ApiError にして投げるので、戻り値は成功の本文だけにする
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  });
}

if (import.meta.main) {
  await generate({ input: specPath, outDirs });
}
