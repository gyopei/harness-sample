import { pino } from "pino";
import { afterEach, describe, expect, it } from "vitest";
import { createApp as createAppWith } from "../../src/http/app.ts";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { databaseUrl } from "../support/db.ts";
import { createTestOidcClient } from "../support/idp.ts";

const opened: Database[] = [];

function open(url: string): Database {
  const database = createDatabase(url);
  opened.push(database);
  return database;
}

function createApp(deps: { pingDatabase: () => Promise<void> }) {
  return createAppWith({
    ...deps,
    db: open(databaseUrl).db,
    appOrigin: "http://localhost:4173",
    oidc: createTestOidcClient("http://localhost:4173"),
    logger: pino({ level: "silent" }),
  });
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((db) => db.close()));
});

describe("GET /healthz", () => {
  it("DB に接続できれば 200 を返す", async () => {
    const database = open(databaseUrl);
    const app = createApp({ pingDatabase: database.ping });

    const res = await app.request("/healthz");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });

  it("DB に接続できなければ 503 を返し、接続先や原因を応答に出さない", async () => {
    const nothingListening = "postgres://conduit:secret@127.0.0.1:1/conduit";
    const database = open(nothingListening);
    const app = createApp({ pingDatabase: database.ping });

    const res = await app.request("/healthz");

    expect(res.status).toBe(503);
    const body = await res.text();
    expect(JSON.parse(body)).toEqual({ status: "unavailable" });
    expect(body).not.toMatch(/127\.0\.0\.1|secret|ECONNREFUSED/);
  });

  it("呼ばれるたびに DB に問い合わせる（前の結果を使い回さない）", async () => {
    let up = true;
    const app = createApp({
      pingDatabase: async () => {
        if (!up) throw new Error("down");
      },
    });

    expect((await app.request("/healthz")).status).toBe(200);
    up = false;
    expect((await app.request("/healthz")).status).toBe(503);
  });

  it("GET のほかのメソッドは受け付けない", async () => {
    const database = open(databaseUrl);
    const app = createApp({ pingDatabase: database.ping });

    const res = await app.request("/healthz", { method: "POST" });

    expect(res.status).toBe(404);
  });
});
