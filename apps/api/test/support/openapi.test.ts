// 応答を OpenAPI（packages/api-contract/openapi.yml）と照合するヘルパー自体のテスト。
// 契約と違う応答で失敗しなければ、契約テストはどれも契約からのずれを見逃す
import { describe, expect, it } from "vitest";
import { assertMatchesOpenApi } from "./openapi.ts";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=UTF-8" },
  });
}

const user = { email: "alice@example.com", username: "alice", bio: null };

describe("assertMatchesOpenApi", () => {
  it("OpenAPI どおりの応答なら通る", async () => {
    await assertMatchesOpenApi(
      { method: "GET", path: "/api/user" },
      json(200, { user }),
    );
  });

  it("必須の項目が欠けた応答なら失敗する", async () => {
    const { username: _, ...withoutUsername } = user;

    await expect(
      assertMatchesOpenApi(
        { method: "GET", path: "/api/user" },
        json(200, { user: withoutUsername }),
      ),
    ).rejects.toThrow(/username/);
  });

  it("項目の型が違う応答なら失敗する", async () => {
    await expect(
      assertMatchesOpenApi(
        { method: "GET", path: "/api/user" },
        json(200, { user: { ...user, bio: 1 } }),
      ),
    ).rejects.toThrow(/bio/);
  });

  it("形式（format）が違う応答なら失敗する", async () => {
    await expect(
      assertMatchesOpenApi(
        { method: "GET", path: "/api/user" },
        json(200, { user: { ...user, email: "not-an-email" } }),
      ),
    ).rejects.toThrow(/email/);
  });

  it("操作に書いていないステータスなら失敗する", async () => {
    await expect(
      assertMatchesOpenApi(
        { method: "GET", path: "/api/user" },
        json(500, { errors: { body: ["boom"] } }),
      ),
    ).rejects.toThrow(/500/);
  });

  it("OpenAPI にない操作なら失敗する", async () => {
    await expect(
      assertMatchesOpenApi(
        { method: "DELETE", path: "/api/user" },
        json(200, { user }),
      ),
    ).rejects.toThrow(/DELETE \/api\/user/);
  });

  it("書いていない Content-Type なら失敗する", async () => {
    await expect(
      assertMatchesOpenApi(
        { method: "GET", path: "/api/user" },
        new Response(JSON.stringify({ user }), {
          status: 200,
          headers: { "content-type": "text/plain" },
        }),
      ),
    ).rejects.toThrow(/text\/plain/);
  });

  it("パスの引数とクエリを含むパスを、操作に当てはめる", async () => {
    await assertMatchesOpenApi(
      { method: "GET", path: "/api/profiles/alice?x=1" },
      json(404, { errors: { profile: ["not found"] } }),
    );
  });

  it("引数のないパスを、引数のあるパスより先に当てはめる", async () => {
    // /articles/{slug} に当てはめると、article がないので失敗する
    await assertMatchesOpenApi(
      { method: "GET", path: "/api/articles/feed" },
      json(200, { articles: [], articlesCount: 0 }),
    );
  });

  it("本文のない応答に本文があれば失敗する", async () => {
    await assertMatchesOpenApi(
      { method: "DELETE", path: "/api/articles/a-1" },
      new Response(null, { status: 204 }),
    );
    await expect(
      assertMatchesOpenApi(
        { method: "GET", path: "/api/auth/login" },
        json(302, {}),
      ),
    ).rejects.toThrow(/本文/);
  });
});
