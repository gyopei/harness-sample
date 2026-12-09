import { describe, expect, it } from "vitest";
import { loadConfig, loadMigrationConfig } from "../../src/shared/config.ts";

const databaseUrl = "postgres://conduit:conduit@localhost:5432/conduit";
const appOrigin = "http://localhost:4173";
const oidc = {
  issuer: "http://localhost:8080/default",
  clientId: "conduit",
  clientSecret: "conduit",
};
const env = {
  DATABASE_URL: databaseUrl,
  APP_ORIGIN: appOrigin,
  OIDC_ISSUER: oidc.issuer,
  OIDC_CLIENT_ID: oidc.clientId,
  OIDC_CLIENT_SECRET: oidc.clientSecret,
};

describe("loadConfig", () => {
  it("環境変数から設定を読む", () => {
    expect(loadConfig({ ...env, PORT: "4000" })).toEqual({
      databaseUrl,
      port: 4000,
      appOrigin,
      oidc,
    });
  });

  it("PORT がなければ 3000 にする", () => {
    expect(loadConfig(env).port).toBe(3000);
  });

  it.each([
    "DATABASE_URL",
    "APP_ORIGIN",
    "OIDC_ISSUER",
    "OIDC_CLIENT_ID",
    "OIDC_CLIENT_SECRET",
  ])("%s がなければ、変数の名前を示して失敗する", (name) => {
    expect(() => loadConfig({ ...env, [name]: undefined })).toThrow(
      new RegExp(name),
    );
  });

  it.each(["", "not a url", "mysql://localhost/conduit"])(
    "DATABASE_URL が PostgreSQL の URL でなければ失敗する（%j）",
    (value) => {
      expect(() => loadConfig({ ...env, DATABASE_URL: value })).toThrow(
        /DATABASE_URL/,
      );
    },
  );

  it.each([
    "",
    "localhost:4173",
    "http://localhost:4173/",
    "http://localhost:4173/app",
    "ftp://localhost",
  ])(
    "APP_ORIGIN がオリジン（スキーム、ホスト、ポートだけ）でなければ失敗する（%j）",
    (value) => {
      expect(() => loadConfig({ ...env, APP_ORIGIN: value })).toThrow(
        /APP_ORIGIN/,
      );
    },
  );

  it.each(["0", "65536", "abc", "3000.5"])(
    "PORT がポート番号でなければ失敗する（%j）",
    (value) => {
      expect(() => loadConfig({ ...env, PORT: value })).toThrow(/PORT/);
    },
  );

  it("失敗のメッセージに、設定の値（パスワードを含みうる）を出さない", () => {
    expect(() =>
      loadConfig({
        ...env,
        DATABASE_URL: "mysql://user:hunter2@localhost/conduit",
      }),
    ).toThrow(
      expect.objectContaining({
        message: expect.not.stringMatching(/hunter2/),
      }),
    );
  });
});

describe("loadMigrationConfig", () => {
  it("DATABASE_URL だけを読み、api だけが使う変数（APP_ORIGIN）は求めない", () => {
    expect(loadMigrationConfig({ DATABASE_URL: databaseUrl })).toEqual({
      databaseUrl,
    });
  });

  it("DATABASE_URL がなければ、変数の名前を示して失敗する", () => {
    expect(() => loadMigrationConfig({})).toThrow(/DATABASE_URL/);
  });
});
