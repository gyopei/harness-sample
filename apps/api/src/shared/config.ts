// 設定の読み方と検証: docs/concepts/operations.md#設定とシークレット
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
});

export interface Config {
  databaseUrl: string;
  port: number;
}

/** 環境変数から設定を読んで検証する。足りないか正しくなければ、変数の名前と理由を示して例外を投げる。 */
export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): Config {
  const result = schema.safeParse(env, { reportInput: false });
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`設定が正しくない: ${issues}`);
  }
  return { databaseUrl: result.data.DATABASE_URL, port: result.data.PORT };
}
