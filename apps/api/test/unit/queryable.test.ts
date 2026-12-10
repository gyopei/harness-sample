// この確かめは型の検査（just lint の typecheck）で効く。実行時には何も確かめない
import { expect, it } from "vitest";
import type { Db, Queryable } from "../../src/db/client.ts";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

it("リポジトリに渡す型は、db もトランザクションも受け取り、トランザクションを張れない", () => {
  const fromDb = (db: Db): Queryable => db;
  const fromTx = (tx: Tx): Queryable => tx;
  const transactionOf = (db: Queryable) =>
    // @ts-expect-error リポジトリの中ではトランザクションを張らない。張るのはトランザクションスクリプト
    db.transaction;

  expect([fromDb, fromTx, transactionOf]).toHaveLength(3);
});
