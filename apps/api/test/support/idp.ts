// ログインは裏口を作らず、模擬の IdP（mock-oauth2-server）のログイン画面を通す: docs/adr/0014-authentication-with-cognito.md
import { createOidcClient, type OidcClient } from "../../src/shared/oidc.ts";

/** テストが使う模擬の IdP の発行者の URL。環境変数 OIDC_ISSUER で差し替えられる。既定は compose.yaml の mock-oauth2-server。 */
export const issuer =
  process.env.OIDC_ISSUER ?? "http://localhost:8080/default";

/** テストのアプリに渡す OIDC のクライアント。IdP には最初のログインのときに問い合わせる。 */
export function createTestOidcClient(appOrigin: string): OidcClient {
  return createOidcClient({
    issuer,
    clientId: "conduit",
    clientSecret: "conduit",
    appOrigin,
  });
}

/**
 * IdP のログイン画面に、利用者として sub と claims を送る。IdP が返すコールバックの URL のパスとクエリ（/api/auth/callback?...）を返す。
 * authorizeUrl は StartLogin が返した Location。
 */
export async function signInAtIdp(
  authorizeUrl: string,
  user: { sub: string; claims?: Record<string, unknown> },
): Promise<string> {
  let res: Response;
  try {
    res = await fetch(authorizeUrl, {
      method: "POST",
      body: new URLSearchParams({
        username: user.sub,
        claims: JSON.stringify(user.claims ?? {}),
      }),
      redirect: "manual",
    });
  } catch (cause) {
    throw new Error(
      `模擬の IdP（${new URL(authorizeUrl).host}）に接続できない。Compose を起動してから流す: just up`,
      { cause },
    );
  }
  const location = res.headers.get("location");
  if (res.status !== 302 || location === null) {
    throw new Error(
      `IdP がコールバックへリダイレクトしなかった: ${res.status}`,
    );
  }
  const callback = new URL(location);
  return callback.pathname + callback.search;
}
