import { describe, expect, it } from "vitest";
import {
  isSessionActive,
  shouldTouchSession,
} from "../../src/modules/auth/domain/session.ts";

const hour = 60 * 60 * 1000;
const now = new Date("2026-12-08T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const later = (ms: number) => new Date(now.getTime() + ms);

describe("isSessionActive", () => {
  it("有効期限の前なら有効", () => {
    expect(isSessionActive({ expiresAt: later(1) }, now)).toBe(true);
  });

  it("有効期限を過ぎていれば無効", () => {
    expect(isSessionActive({ expiresAt: ago(1) }, now)).toBe(false);
  });

  it("有効期限ちょうどなら無効", () => {
    expect(isSessionActive({ expiresAt: now }, now)).toBe(false);
  });
});

describe("shouldTouchSession", () => {
  it("最終アクセス日時の書き込みから1時間に満たなければ書き込まない", () => {
    expect(shouldTouchSession(ago(hour - 1), now)).toBe(false);
  });

  it("最終アクセス日時の書き込みから1時間たっていれば書き込む", () => {
    expect(shouldTouchSession(ago(hour), now)).toBe(true);
  });
});
