import * as client from "openid-client";

/** IdP の ID トークンから使う値。ほかのクレームとトークンは捨てる。 */
export interface IdpUser {
  sub: string;
  email: string;
}

/** ログインを始めるときに作り、コールバックまで DB に置く照合値。 */
export interface LoginChecks {
  state: string;
  nonce: string;
  codeVerifier: string;
}

/**
 * IdP ごとに違うログアウトの URL を作る。既定は OpenID Connect の RP-Initiated Logout（discovery の end_session_endpoint）。
 * 標準に従わない IdP（Cognito など）は、これを差し替える。
 */
export type LogoutUrlBuilder = (
  server: client.ServerMetadata,
  params: { clientId: string; postLogoutRedirectUri: string },
) => URL;

/** OpenID Connect の RP-Initiated Logout の URL。IdP の end_session_endpoint へ、client_id と戻り先を付けて送る。 */
export const standardLogoutUrl: LogoutUrlBuilder = (server, params) => {
  if (server.end_session_endpoint === undefined) {
    throw new Error("IdP の discovery に end_session_endpoint がない");
  }
  const url = new URL(server.end_session_endpoint);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set(
    "post_logout_redirect_uri",
    params.postLogoutRedirectUri,
  );
  return url;
};

/** api が OIDC の認可コードフロー（PKCE 付き）のクライアントとして IdP とやり取りする口。 */
export interface OidcClient {
  /** 照合値を作り、IdP の認可エンドポイントの URL とともに返す。 */
  startLogin(): Promise<{ authorizationUrl: URL; checks: LoginChecks }>;
  /**
   * コールバックのクエリ（code、state、error）の認可コードをトークンと交換し、ID トークンを検証して sub と email を返す。
   * IdP がエラーを返した、コードやトークンが正しくない、email がない、のどれかなら null を返す。IdP に届かないなどの想定外のものは例外のまま投げる。
   */
  completeLogin(
    callbackParams: URLSearchParams,
    checks: LoginChecks,
  ): Promise<IdpUser | null>;
  /** IdP 側のログインの状態を終わらせる URL。終わったら自分のオリジンの / に戻す。 */
  logoutUrl(): Promise<URL>;
}

export interface OidcClientOptions {
  /** 発行者の URL。discovery（/.well-known/openid-configuration）の場所を決める。接続先の IdP はこれだけで変える */
  issuer: string;
  clientId: string;
  clientSecret: string;
  /** 自分のオリジン。コールバックとログアウトの戻り先の URL を作る */
  appOrigin: string;
  buildLogoutUrl?: LogoutUrlBuilder;
}

/** OIDC のクライアントを作る。IdP の discovery は最初に使うときに取りにいき、成功したら使い回す。 */
export function createOidcClient(options: OidcClientOptions): OidcClient {
  const redirectUri = `${options.appOrigin}/api/auth/callback`;
  const buildLogoutUrl = options.buildLogoutUrl ?? standardLogoutUrl;
  let discovered: Promise<client.Configuration> | undefined;

  const configuration = () => {
    discovered ??= client
      .discovery(
        new URL(options.issuer),
        options.clientId,
        options.clientSecret,
        undefined,
        // 模擬の IdP は http で動くので、http の発行者のときだけ許す
        new URL(options.issuer).protocol === "http:"
          ? { execute: [client.allowInsecureRequests] }
          : undefined,
      )
      .catch((error: unknown) => {
        discovered = undefined;
        throw error;
      });
    return discovered;
  };

  return {
    async startLogin() {
      const config = await configuration();
      const checks: LoginChecks = {
        state: client.randomState(),
        nonce: client.randomNonce(),
        codeVerifier: client.randomPKCECodeVerifier(),
      };
      const authorizationUrl = client.buildAuthorizationUrl(config, {
        redirect_uri: redirectUri,
        scope: "openid email",
        state: checks.state,
        nonce: checks.nonce,
        code_challenge: await client.calculatePKCECodeChallenge(
          checks.codeVerifier,
        ),
        code_challenge_method: "S256",
      });
      return { authorizationUrl, checks };
    },

    async completeLogin(callbackParams, checks) {
      const config = await configuration();
      // api が受け取った URL のホストは、CloudFront の後ろでは IdP に登録した戻り先と違うので、戻り先の URL にクエリを付け直す
      const callbackUrl = new URL(redirectUri);
      callbackUrl.search = callbackParams.toString();
      let tokens: client.TokenEndpointResponse &
        client.TokenEndpointResponseHelpers;
      try {
        tokens = await client.authorizationCodeGrant(config, callbackUrl, {
          expectedState: checks.state,
          expectedNonce: checks.nonce,
          pkceCodeVerifier: checks.codeVerifier,
          idTokenExpected: true,
        });
      } catch (error) {
        if (isRejectedLogin(error)) return null;
        throw error;
      }
      const claims = tokens.claims();
      if (claims === undefined || typeof claims.email !== "string") return null;
      return { sub: claims.sub, email: claims.email };
    },

    async logoutUrl() {
      return buildLogoutUrl((await configuration()).serverMetadata(), {
        clientId: options.clientId,
        postLogoutRedirectUri: `${options.appOrigin}/`,
      });
    },
  };
}

// IdP が断った（エラーの応答、正しくないコード）か、応答やトークンの検証に落ちたもの。通信の失敗は含めない
function isRejectedLogin(error: unknown): boolean {
  return (
    error instanceof client.AuthorizationResponseError ||
    error instanceof client.ResponseBodyError ||
    (error instanceof client.ClientError &&
      error.code !== "OAUTH_RESPONSE_IS_NOT_CONFORM")
  );
}
