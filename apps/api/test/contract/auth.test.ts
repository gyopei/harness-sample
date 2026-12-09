import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { pino } from "pino";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { loginAttempts, sessions, users } from "../../src/db/schema.ts";
import { createApp } from "../../src/http/app.ts";
import { hashSessionId } from "../../src/shared/session-id.ts";
import { createClient, type ApiRequest } from "../support/client.ts";
import { createTestDatabase, type TestDatabase } from "../support/db.ts";
import { createTestOidcClient, issuer, signInAtIdp } from "../support/idp.ts";
import { createSession } from "../support/session.ts";

const appOrigin = "http://localhost:4173";
const loginFailed = "/login?error=login_failed";
// 失敗のテストで IdP にログインする利用者。email を持たせ、email がないことで失敗しないようにする
const alice = { sub: "alice", claims: { email: "alice@example.com" } };

let testDatabase: TestDatabase;
let database: Database;
let request: ApiRequest;

beforeEach(async () => {
  testDatabase = await createTestDatabase();
  await migrateDatabase(testDatabase.url);
  database = createDatabase(testDatabase.url);
  const app = createApp({
    pingDatabase: database.ping,
    db: database.db,
    appOrigin,
    oidc: createTestOidcClient(appOrigin),
    logger: pino({ level: "silent" }),
  });
  request = createClient({ app, origin: appOrigin });
});

afterEach(async () => {
  await database.close();
  await testDatabase.drop();
});

/** Set-Cookie のうち name のものを、値と属性に分けて返す。なければ undefined。 */
function cookieOf(
  res: Response,
  name: string,
): { value: string; attributes: string[] } | undefined {
  const line = res.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith(`${name}=`));
  if (line === undefined) return undefined;
  const [pair, ...attributes] = line.split("; ");
  return { value: pair!.slice(name.length + 1), attributes: attributes.sort() };
}

/** StartLogin を呼び、IdP の認可の URL とログイン用の Cookie の値を返す。 */
async function startLogin(): Promise<{
  authorizeUrl: string;
  loginId: string;
}> {
  const res = await request("/api/auth/login");
  expect(res.status).toBe(302);
  return {
    authorizeUrl: res.headers.get("location")!,
    loginId: cookieOf(res, "__Host-login")!.value,
  };
}

function callback(path: string, loginId: string | undefined) {
  return request(path, {
    headers: loginId === undefined ? {} : { cookie: `__Host-login=${loginId}` },
  });
}

/** ログインを始め、IdP でログインし、コールバックを呼ぶ。コールバックの応答を返す。 */
async function login(
  sub: string,
  email = `${sub}@example.com`,
): Promise<Response> {
  const { authorizeUrl, loginId } = await startLogin();
  const path = await signInAtIdp(authorizeUrl, { sub, claims: { email } });
  return callback(path, loginId);
}

async function countRows(table: typeof sessions | typeof loginAttempts) {
  return (await database.db.select().from(table)).length;
}

function expectLoginFailed(res: Response): void {
  expect(res.status).toBe(302);
  expect(res.headers.get("location")).toBe(loginFailed);
  expect(cookieOf(res, "__Host-session")).toBeUndefined();
  expect(cookieOf(res, "__Host-login")?.attributes).toContain("Max-Age=0");
}

describe("GET /api/auth/login", () => {
  it("IdP の認可エンドポイントへ、PKCE 付きの認可コードフローでリダイレクトする", async () => {
    const res = await request("/api/auth/login");

    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("location")!);
    expect(location.origin + location.pathname).toBe(`${issuer}/authorize`);
    const params = location.searchParams;
    expect(params.get("response_type")).toBe("code");
    expect(params.get("client_id")).toBe("conduit");
    expect(params.get("redirect_uri")).toBe(`${appOrigin}/api/auth/callback`);
    expect(params.get("scope")!.split(" ")).toEqual(
      expect.arrayContaining(["openid", "email"]),
    );
    expect(params.get("code_challenge_method")).toBe("S256");
    expect(params.get("code_challenge")).toBeTruthy();
    expect(params.get("state")).toBeTruthy();
    expect(params.get("nonce")).toBeTruthy();
  });

  it("ログイン用の Cookie を Lax で10分だけ設定し、照合値は DB にだけ置く", async () => {
    const res = await request("/api/auth/login");

    const cookie = cookieOf(res, "__Host-login")!;
    expect(cookie.attributes).toEqual(
      ["HttpOnly", "Max-Age=600", "Path=/", "SameSite=Lax", "Secure"].sort(),
    );
    const params = new URL(res.headers.get("location")!).searchParams;
    expect(cookie.value).not.toContain(params.get("state")!);
    const [row] = await database.db
      .select()
      .from(loginAttempts)
      .where(eq(loginAttempts.idHash, hashSessionId(cookie.value)));
    expect(row!.state).toBe(params.get("state"));
    expect(row!.nonce).toBe(params.get("nonce"));
    expect(row!.codeVerifier).not.toBe(params.get("code_challenge"));
    expect(cookieOf(res, "__Host-session")).toBeUndefined();
  });

  it("照合値は10分で切れる", async () => {
    const before = Date.now();
    const res = await request("/api/auth/login");

    const [row] = await database.db
      .select()
      .from(loginAttempts)
      .where(
        eq(
          loginAttempts.idHash,
          hashSessionId(cookieOf(res, "__Host-login")!.value),
        ),
      );
    const tenMinutes = 10 * 60 * 1000;
    expect(row!.expiresAt.getTime()).toBeGreaterThanOrEqual(
      before + tenMinutes,
    );
    expect(row!.expiresAt.getTime()).toBeLessThanOrEqual(
      Date.now() + tenMinutes,
    );
  });

  it("呼ぶたびに、別の state、nonce、ログイン用の Cookie を作る", async () => {
    const first = await request("/api/auth/login");
    const second = await request("/api/auth/login");

    const a = new URL(first.headers.get("location")!).searchParams;
    const b = new URL(second.headers.get("location")!).searchParams;
    expect(a.get("state")).not.toBe(b.get("state"));
    expect(a.get("nonce")).not.toBe(b.get("nonce"));
    expect(a.get("code_challenge")).not.toBe(b.get("code_challenge"));
    expect(cookieOf(first, "__Host-login")!.value).not.toBe(
      cookieOf(second, "__Host-login")!.value,
    );
  });
});

describe("GET /api/auth/callback", () => {
  it("初めてのログインでユーザーを作り、セッションの Cookie を付けて / へリダイレクトする", async () => {
    const sub = `sub-${randomUUID()}`;

    const res = await login(sub, "alice@example.com");

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/");
    const session = cookieOf(res, "__Host-session")!;
    expect(session.attributes).toEqual(
      [
        "HttpOnly",
        "Max-Age=604800",
        "Path=/",
        "SameSite=Strict",
        "Secure",
      ].sort(),
    );
    const [user] = await database.db
      .select()
      .from(users)
      .where(eq(users.idpSubject, sub));
    expect(user!.email).toBe("alice@example.com");
    expect(user!.username).toMatch(/^user-[a-z0-9]{8}$/);
    const [row] = await database.db
      .select()
      .from(sessions)
      .where(eq(sessions.idHash, hashSessionId(session.value)));
    expect(row!.userId).toBe(user!.id);
  });

  it("作ったセッションは7日で切れる", async () => {
    const before = Date.now();
    const res = await login(`sub-${randomUUID()}`);

    const session = cookieOf(res, "__Host-session")!;
    const [row] = await database.db
      .select()
      .from(sessions)
      .where(eq(sessions.idHash, hashSessionId(session.value)));
    const week = 7 * 24 * 60 * 60 * 1000;
    expect(row!.expiresAt.getTime()).toBeGreaterThanOrEqual(before + week);
    expect(row!.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + week);
  });

  it("ログイン用の Cookie を失効させ、照合値の行を消す", async () => {
    const res = await login(`sub-${randomUUID()}`);

    const cookie = cookieOf(res, "__Host-login")!;
    expect(cookie.value).toBe("");
    expect(cookie.attributes).toContain("Max-Age=0");
    expect(await countRows(loginAttempts)).toBe(0);
  });

  it("2回目のログインでは同じユーザーにし、メールアドレスを ID トークンの値に更新する", async () => {
    const sub = `sub-${randomUUID()}`;
    await login(sub, "old@example.com");

    await login(sub, "new@example.com");

    const rows = await database.db
      .select()
      .from(users)
      .where(eq(users.idpSubject, sub));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.email).toBe("new@example.com");
  });

  it("ログインのたびに新しいセッションIDを発行する", async () => {
    const sub = `sub-${randomUUID()}`;

    const first = cookieOf(await login(sub), "__Host-session")!.value;
    const second = cookieOf(await login(sub), "__Host-session")!.value;

    expect(first).not.toBe(second);
    expect(await countRows(sessions)).toBe(2);
  });

  it("別の利用者には、別のユーザー名を作る", async () => {
    await login(`sub-${randomUUID()}`);
    await login(`sub-${randomUUID()}`);

    const rows = await database.db.select().from(users);
    expect(new Set(rows.map((row) => row.username)).size).toBe(2);
  });

  describe("失敗したら、セッションを作らずに /login?error=login_failed へリダイレクトする", () => {
    it("state がログイン用の Cookie の照合値と合わない", async () => {
      const mine = await startLogin();
      const theirs = await startLogin();
      const path = await signInAtIdp(theirs.authorizeUrl, alice);

      const res = await callback(path, mine.loginId);

      expectLoginFailed(res);
      expect(await countRows(sessions)).toBe(0);
    });

    it("ログイン用の照合値が期限切れ", async () => {
      const { authorizeUrl, loginId } = await startLogin();
      const path = await signInAtIdp(authorizeUrl, alice);
      await database.db
        .update(loginAttempts)
        .set({ expiresAt: new Date(Date.now() - 1000) });

      const res = await callback(path, loginId);

      expectLoginFailed(res);
      expect(await countRows(sessions)).toBe(0);
    });

    it("使い済みの照合値で、もう一度コールバックを呼ぶ", async () => {
      const { authorizeUrl, loginId } = await startLogin();
      const path = await signInAtIdp(authorizeUrl, alice);
      const first = await callback(path, loginId);
      expect(first.headers.get("location")).toBe("/");

      const again = await callback(path, loginId);
      // IdP は同じ state で新しい認可コードを出すので、使い済みかどうかは api の照合値でしか止まらない
      const fresh = await callback(
        await signInAtIdp(authorizeUrl, alice),
        loginId,
      );

      expectLoginFailed(again);
      expectLoginFailed(fresh);
      expect(await countRows(sessions)).toBe(1);
    });

    it("ログイン用の Cookie がない", async () => {
      const { authorizeUrl } = await startLogin();
      const path = await signInAtIdp(authorizeUrl, alice);

      const res = await callback(path, undefined);

      expectLoginFailed(res);
      expect(await countRows(sessions)).toBe(0);
    });

    it("DB にないログイン用の Cookie", async () => {
      const { authorizeUrl } = await startLogin();
      const path = await signInAtIdp(authorizeUrl, alice);

      const res = await callback(path, "not-a-known-login");

      expectLoginFailed(res);
      expect(await countRows(sessions)).toBe(0);
    });

    it("IdP がエラーを返した", async () => {
      const { authorizeUrl, loginId } = await startLogin();
      const state = new URL(authorizeUrl).searchParams.get("state")!;

      const res = await callback(
        `/api/auth/callback?error=access_denied&state=${state}`,
        loginId,
      );

      expectLoginFailed(res);
      expect(await countRows(sessions)).toBe(0);
    });

    it("認可コードが IdP の発行したものでない", async () => {
      const { authorizeUrl, loginId } = await startLogin();
      const state = new URL(authorizeUrl).searchParams.get("state")!;

      const res = await callback(
        `/api/auth/callback?code=forged&state=${state}`,
        loginId,
      );

      expectLoginFailed(res);
      expect(await countRows(sessions)).toBe(0);
    });

    it("ID トークンにメールアドレスがない", async () => {
      const { authorizeUrl, loginId } = await startLogin();
      const path = await signInAtIdp(authorizeUrl, { sub: "alice" });

      const res = await callback(path, loginId);

      expectLoginFailed(res);
      expect(await countRows(sessions)).toBe(0);
    });

    it("失敗しても、照合値の行を消す", async () => {
      const mine = await startLogin();
      const theirs = await startLogin();
      const path = await signInAtIdp(theirs.authorizeUrl, alice);

      await callback(path, mine.loginId);

      const rows = await database.db.select().from(loginAttempts);
      expect(rows.map((row) => row.idHash)).toEqual([
        hashSessionId(theirs.loginId),
      ]);
    });
  });
});

describe("POST /api/auth/logout", () => {
  it("セッションを削除して Cookie を失効させ、IdP のログアウトの URL を返す", async () => {
    const { sessionId } = await createSession(database);

    const res = await request("/api/auth/logout", {
      method: "POST",
      headers: { cookie: `__Host-session=${sessionId}` },
    });

    expect(res.status).toBe(200);
    const { logoutUrl } = await res.json();
    const url = new URL(logoutUrl);
    expect(url.origin + url.pathname).toBe(`${issuer}/endsession`);
    expect(url.searchParams.get("client_id")).toBe("conduit");
    expect(url.searchParams.get("post_logout_redirect_uri")).toBe(
      `${appOrigin}/`,
    );
    const cookie = cookieOf(res, "__Host-session")!;
    expect(cookie.value).toBe("");
    expect(cookie.attributes).toContain("Max-Age=0");
    expect(await countRows(sessions)).toBe(0);
  });

  it("ログアウトしたセッションでは、もう呼べない", async () => {
    const { sessionId } = await createSession(database);
    const init = {
      method: "POST",
      headers: { cookie: `__Host-session=${sessionId}` },
    };
    await request("/api/auth/logout", init);

    const res = await request("/api/auth/logout", init);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is invalid"] } });
  });

  it("ほかのユーザーのセッションは消さない", async () => {
    const mine = await createSession(database);
    await createSession(database);

    await request("/api/auth/logout", {
      method: "POST",
      headers: { cookie: `__Host-session=${mine.sessionId}` },
    });

    expect(await countRows(sessions)).toBe(1);
  });

  it("セッションがなければ 401 を返す", async () => {
    const res = await request("/api/auth/logout", { method: "POST" });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it("Origin が違えば 403 を返し、セッションを消さない", async () => {
    const { sessionId } = await createSession(database);

    const res = await request("/api/auth/logout", {
      method: "POST",
      headers: {
        cookie: `__Host-session=${sessionId}`,
        origin: "http://evil.example",
      },
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
    expect(await countRows(sessions)).toBe(1);
  });
});
