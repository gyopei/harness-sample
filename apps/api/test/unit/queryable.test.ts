// この確かめは型の検査（just lint の typecheck）で効く。実行時には何も確かめない
import { expect, it } from "vitest";
import type { Db, Queryable } from "../../src/db/client.ts";
import type * as articles from "../../src/modules/articles/repositories/articles.ts";
import type * as loginAttempts from "../../src/modules/auth/repositories/login-attempts.ts";
import type * as sessions from "../../src/modules/auth/repositories/sessions.ts";
import type * as authUsers from "../../src/modules/auth/repositories/users.ts";
import type * as profiles from "../../src/modules/profiles/repositories/profiles.ts";
import type * as users from "../../src/modules/users/repositories/users.ts";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

// リポジトリのモジュールの関数のうち、最初の引数でトランザクションを張れるものの名前。モジュールの合併型には、モジュールごとに当てる
type OpensTransaction<Module> = Module extends unknown
  ? {
      [Name in keyof Module]: Module[Name] extends (
        db: infer First,
        ...rest: never[]
      ) => unknown
        ? "transaction" extends keyof First
          ? Name
          : never
        : never;
    }[keyof Module]
  : never;

type Repositories =
  | typeof articles
  | typeof loginAttempts
  | typeof sessions
  | typeof authUsers
  | typeof profiles
  | typeof users;

it("リポジトリに渡す型は、db もトランザクションも受け取り、トランザクションを張れない", () => {
  const fromDb = (db: Db): Queryable => db;
  const fromTx = (tx: Tx): Queryable => tx;
  const transactionOf = (db: Queryable) =>
    // @ts-expect-error リポジトリの中ではトランザクションを張らない。張るのはトランザクションスクリプト
    db.transaction;

  expect([fromDb, fromTx, transactionOf]).toHaveLength(3);
});

it("リポジトリの関数は、トランザクションを張れる型を受け取らない", () => {
  // 受け取る関数があると、その名前が型に残り、never でなくなって型の検査で落ちる
  const none: [OpensTransaction<Repositories>] extends [never] ? true : false =
    true;

  expect(none).toBe(true);
});
