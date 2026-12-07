// 設定を環境変数から読み、起動時に検証することを確かめる（docs/concepts/operations.md#設定とシークレット）
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/shared/config.ts";

const databaseUrl = "postgres://conduit:conduit@localhost:5432/conduit";

describe("loadConfig", () => {
  it("環境変数から設定を読む", () => {
    expect(loadConfig({ DATABASE_URL: databaseUrl, PORT: "4000" })).toEqual({
      databaseUrl,
      port: 4000,
    });
  });

  it("PORT がなければ 3000 にする", () => {
    expect(loadConfig({ DATABASE_URL: databaseUrl }).port).toBe(3000);
  });

  it("DATABASE_URL がなければ、変数の名前を示して失敗する", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });

  it.each(["", "not a url", "mysql://localhost/conduit"])(
    "DATABASE_URL が PostgreSQL の URL でなければ失敗する（%j）",
    (value) => {
      expect(() => loadConfig({ DATABASE_URL: value })).toThrow(/DATABASE_URL/);
    },
  );

  it.each(["0", "65536", "abc", "3000.5"])(
    "PORT がポート番号でなければ失敗する（%j）",
    (value) => {
      expect(() =>
        loadConfig({ DATABASE_URL: databaseUrl, PORT: value }),
      ).toThrow(/PORT/);
    },
  );

  it("失敗のメッセージに、設定の値（パスワードを含みうる）を出さない", () => {
    expect(() =>
      loadConfig({ DATABASE_URL: "mysql://user:hunter2@localhost/conduit" }),
    ).toThrow(
      expect.objectContaining({
        message: expect.not.stringMatching(/hunter2/),
      }),
    );
  });
});
