import { z } from "zod";

const migrationSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

const schema = migrationSchema.extend({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .refine((value) => URL.parse(value)?.origin === value, {
      message:
        "スキーム、ホスト、ポートだけを書く（末尾の / やパスは付けない）",
    }),
  OIDC_ISSUER: z.url({ protocol: /^https?$/ }),
  OIDC_CLIENT_ID: z.string().min(1),
  OIDC_CLIENT_SECRET: z.string().min(1),
});

export interface Config {
  databaseUrl: string;
  port: number;
  /** 自分のオリジン。更新系のリクエストの Origin ヘッダーと照合する。 */
  appOrigin: string;
  /** ログインに使う IdP の、発行者の URL と、IdP に登録したクライアント */
  oidc: { issuer: string; clientId: string; clientSecret: string };
}

/** api の設定を環境変数から読んで検証する。足りないか正しくなければ、変数の名前と理由を示して例外を投げる。 */
export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): Config {
  const data = parse(schema, env);
  return {
    databaseUrl: data.DATABASE_URL,
    port: data.PORT,
    appOrigin: data.APP_ORIGIN,
    oidc: {
      issuer: data.OIDC_ISSUER,
      clientId: data.OIDC_CLIENT_ID,
      clientSecret: data.OIDC_CLIENT_SECRET,
    },
  };
}

/** マイグレーションの設定（DB の接続先だけ）を環境変数から読んで検証する。失敗のしかたは loadConfig と同じ。 */
export function loadMigrationConfig(
  env: Record<string, string | undefined> = process.env,
): { databaseUrl: string } {
  return { databaseUrl: parse(migrationSchema, env).DATABASE_URL };
}

function parse<T extends z.ZodType>(
  target: T,
  env: Record<string, string | undefined>,
): z.output<T> {
  const result = target.safeParse(env, { reportInput: false });
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`設定が正しくない: ${issues}`);
  }
  return result.data;
}
