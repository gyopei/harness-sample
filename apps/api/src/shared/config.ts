// 設定。環境変数から読み、起動時に検証する。足りなければ起動しない（docs/concepts/operations.md#設定とシークレット）
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
});

export interface Config {
  databaseUrl: string;
  port: number;
}

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): Config {
  const result = schema.safeParse(env, { reportInput: false });
  if (!result.success) {
    // 値はパスワードを含みうるので出さず、変数の名前と理由だけを出す
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`設定が正しくない: ${issues}`);
  }
  return { databaseUrl: result.data.DATABASE_URL, port: result.data.PORT };
}
