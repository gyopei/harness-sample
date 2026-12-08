import { assertMatchesOpenApi } from "./openapi.ts";

type Target =
  | {
      /** 直接呼ぶアプリ（createApp の戻り値） */
      app: {
        request(
          input: string,
          init?: RequestInit,
        ): Response | Promise<Response>;
      };
    }
  | {
      /**
       * 起動済みのサーバーの URL。環境変数 BASE_URL からは受け取れない。Vitest がテストの中で "/" に上書きするため。
       */
      baseUrl: string;
    };

/** テストのクライアントの送り先と、すべての呼び出しに付ける Cookie と Origin。 */
export type ClientOptions = Target & {
  /** セッションの Cookie（__Host-session）に入れるID（session.ts の createSession） */
  sessionId?: string;
  /** 更新系（POST、PUT、DELETE）に付ける Origin ヘッダー */
  origin?: string;
};

/** path は /api から始まるパス。init.headers で渡したヘッダーは、Cookie と Origin より優先する。 */
export type ApiRequest = (
  path: string,
  init?: RequestInit,
) => Promise<Response>;

/**
 * 契約テストと結合テストの HTTP クライアントを作る。送り先は、アプリを直接呼ぶ形か、起動済みのサーバーに送る形かを選ぶ。
 * すべての応答を OpenAPI と照合し、合わなければ例外を投げる。リダイレクトはたどらない。
 */
export function createClient(options: ClientOptions): ApiRequest {
  const send = async (path: string, init: RequestInit): Promise<Response> =>
    "app" in options
      ? options.app.request(path, init)
      : fetch(new URL(path, options.baseUrl), { ...init, redirect: "manual" });

  return async (path, init = {}) => {
    const method = (init.method ?? "GET").toUpperCase();
    const headers = new Headers(init.headers);
    if (options.sessionId !== undefined && !headers.has("cookie")) {
      headers.set("cookie", `__Host-session=${options.sessionId}`);
    }
    if (
      options.origin !== undefined &&
      !["GET", "HEAD"].includes(method) &&
      !headers.has("origin")
    ) {
      headers.set("origin", options.origin);
    }

    const response = await send(path, { ...init, method, headers });
    await assertMatchesOpenApi({ method, path }, response.clone());
    return response;
  };
}
