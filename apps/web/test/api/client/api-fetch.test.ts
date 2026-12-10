import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  type ApiErrorDetail,
  apiFetch,
} from "../../../src/api/client/api-fetch.ts";
import {
  createArticle,
  deleteArticle,
  getProfileByUsername,
} from "../../../src/api/client/generated/endpoints.ts";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => {
  fetchMock.mockReset();
});

function respond(status: number, body?: string): void {
  fetchMock.mockResolvedValue(
    new Response(body, {
      status,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
    }),
  );
}

async function errorDetailOf(
  promise: Promise<unknown>,
): Promise<ApiErrorDetail> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiError);
  return (error as ApiError).detail;
}

function sentRequest(): { url: string; init: RequestInit } {
  const [url, init] = fetchMock.mock.calls[0] ?? [];
  return { url: String(url), init: init ?? {} };
}

function sentHeaders(): Headers {
  return new Headers(sentRequest().init.headers);
}

function sha256Hex(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

describe("API のエラーを、種類ごとに1つの型（ApiError）にそろえる", () => {
  it("422 は、errors を持つ invalid になる", async () => {
    respond(422, JSON.stringify({ errors: { title: ["can't be blank"] } }));

    expect(await errorDetailOf(apiFetch("/api/articles", {}))).toEqual({
      kind: "invalid",
      status: 422,
      errors: { title: ["can't be blank"] },
    });
  });

  it("409 は、errors を持つ invalid になる", async () => {
    respond(
      409,
      JSON.stringify({ errors: { username: ["has already been taken"] } }),
    );

    expect(await errorDetailOf(apiFetch("/api/user", {}))).toEqual({
      kind: "invalid",
      status: 409,
      errors: { username: ["has already been taken"] },
    });
  });

  it.each([
    [401, "unauthorized"],
    [403, "forbidden"],
    [404, "not-found"],
  ] as const)("%i は %s になる", async (status, kind) => {
    respond(status, JSON.stringify({ errors: { article: ["not found"] } }));

    expect(await errorDetailOf(apiFetch("/api/articles/x", {}))).toEqual({
      kind,
    });
  });

  it.each([500, 502, 503])("%i は server になる", async (status) => {
    respond(status, "");

    expect(await errorDetailOf(apiFetch("/api/tags", {}))).toEqual({
      kind: "server",
      status,
    });
  });

  it("通信できないと network になる", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    expect(await errorDetailOf(apiFetch("/api/tags", {}))).toEqual({
      kind: "network",
    });
  });

  it("本文を読んでいる途中で通信が切れても network になる", async () => {
    const broken = new ReadableStream({
      start(controller) {
        controller.error(new TypeError("network error"));
      },
    });
    fetchMock.mockResolvedValue(new Response(broken, { status: 200 }));

    expect(await errorDetailOf(apiFetch("/api/tags", {}))).toEqual({
      kind: "network",
    });
  });

  it("成功の応答の本文が空なら bad-response になる", async () => {
    respond(200, "");

    expect(await errorDetailOf(apiFetch("/api/tags", {}))).toEqual({
      kind: "bad-response",
      status: 200,
    });
  });

  it("成功の応答の本文が JSON として読めなければ bad-response になる", async () => {
    respond(200, "{");

    expect(await errorDetailOf(apiFetch("/api/tags", {}))).toEqual({
      kind: "bad-response",
      status: 200,
    });
  });

  it("422 の本文が errors の形でなければ bad-response になる", async () => {
    respond(422, "<html>Unprocessable</html>");

    expect(await errorDetailOf(apiFetch("/api/articles", {}))).toEqual({
      kind: "bad-response",
      status: 422,
    });
  });

  it.each([
    [422, { errors: { title: "can't be blank" } }],
    [422, { errors: { title: [1] } }],
    [409, { errors: "has already been taken" }],
    [409, { message: "conflict" }],
  ])(
    "%i の本文の errors が、項目名ごとのメッセージの配列でなければ bad-response になる（%j）",
    async (status, body) => {
      respond(status, JSON.stringify(body));

      expect(await errorDetailOf(apiFetch("/api/user", {}))).toEqual({
        kind: "bad-response",
        status,
      });
    },
  );

  it("OpenAPI にないステータス（400）は bad-response になる", async () => {
    respond(400, JSON.stringify({ message: "Bad Request" }));

    expect(await errorDetailOf(apiFetch("/api/articles", {}))).toEqual({
      kind: "bad-response",
      status: 400,
    });
  });

  it("ApiError は Error なので、TanStack Query の error にそのまま渡る", async () => {
    respond(500, "");

    await expect(apiFetch("/api/tags", {})).rejects.toBeInstanceOf(Error);
  });
});

describe("成功の応答", () => {
  it("本文の JSON を返す", async () => {
    respond(200, JSON.stringify({ tags: ["a"] }));

    expect(await apiFetch("/api/tags", {})).toEqual({ tags: ["a"] });
  });

  it("201 も、本文の JSON を返す", async () => {
    respond(201, JSON.stringify({ article: { slug: "a" } }));

    expect(await apiFetch("/api/articles", { method: "POST" })).toEqual({
      article: { slug: "a" },
    });
  });

  it("204 は本文を読まずに undefined を返す", async () => {
    respond(204);

    expect(await apiFetch("/api/articles/x", { method: "DELETE" })).toBe(
      undefined,
    );
  });
});

describe("x-amz-content-sha256 のヘッダー（本文の SHA-256）", () => {
  it("POST では、本文の SHA-256 を送る", async () => {
    respond(200, "{}");
    const body = JSON.stringify({ article: { title: "記事" } });

    await apiFetch("/api/articles", { method: "POST", body });

    expect(sentHeaders().get("x-amz-content-sha256")).toBe(sha256Hex(body));
  });

  it("PUT では、本文の SHA-256 を送る", async () => {
    respond(200, "{}");
    const body = JSON.stringify({ user: { bio: null } });

    await apiFetch("/api/user", { method: "PUT", body });

    expect(sentHeaders().get("x-amz-content-sha256")).toBe(sha256Hex(body));
  });

  it("本文のない POST でも、空の本文の SHA-256 を送る", async () => {
    respond(200, "{}");

    await apiFetch("/api/auth/logout", { method: "POST" });

    expect(sentHeaders().get("x-amz-content-sha256")).toBe(sha256Hex(""));
  });

  it("GET と DELETE では送らない", async () => {
    respond(200, "{}");
    await apiFetch("/api/tags", {});
    respond(204);
    await apiFetch("/api/articles/x", { method: "DELETE" });

    for (const [, init] of fetchMock.mock.calls) {
      expect(new Headers(init?.headers).has("x-amz-content-sha256")).toBe(
        false,
      );
    }
  });
});

describe("OpenAPI から生成した関数は、apiFetch を通して呼ぶ", () => {
  it("パスの引数を符号化し、/api を付けて呼ぶ", async () => {
    respond(200, JSON.stringify({ profile: {} }));

    await getProfileByUsername("a/b?c");

    expect(sentRequest().url).toBe("/api/profiles/a%2Fb%3Fc");
  });

  it("本文を JSON で送り、その SHA-256 のヘッダーを付ける", async () => {
    respond(200, JSON.stringify({ article: {} }));
    const article = { title: "t", description: "d", body: "b" };

    await createArticle({ article });

    const { init } = sentRequest();
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ article }));
    expect(sentHeaders().get("Content-Type")).toBe("application/json");
    expect(sentHeaders().get("x-amz-content-sha256")).toBe(
      sha256Hex(JSON.stringify({ article })),
    );
  });

  it("エラーは ApiError になる", async () => {
    respond(404, JSON.stringify({ errors: { profile: ["not found"] } }));

    expect(await errorDetailOf(getProfileByUsername("nobody"))).toEqual({
      kind: "not-found",
    });
  });

  it("204 の操作は undefined を返す", async () => {
    respond(204);

    expect(await deleteArticle("x")).toBe(undefined);
  });
});
