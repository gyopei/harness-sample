import { describe, expect, it } from "vitest";
import {
  isSessionActive,
  shouldTouchSession,
} from "../../src/modules/auth/domain/session.ts";

const hour = 60 * 60 * 1000;
const day = 24 * hour;
const now = new Date("2026-12-08T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const later = (ms: number) => new Date(now.getTime() + ms);

describe("isSessionActive", () => {
  it("有効期限の前で、14日以内に使われていれば有効", () => {
    expect(
      isSessionActive({ expiresAt: later(day), lastSeenAt: ago(day) }, now),
    ).toBe(true);
  });

  it("有効期限を過ぎていれば無効", () => {
    expect(
      isSessionActive({ expiresAt: ago(1), lastSeenAt: ago(hour) }, now),
    ).toBe(false);
  });

  it("有効期限ちょうどなら無効", () => {
    expect(
      isSessionActive({ expiresAt: now, lastSeenAt: ago(hour) }, now),
    ).toBe(false);
  });

  it("14日以上使われていなければ、有効期限の前でも無効", () => {
    expect(
      isSessionActive(
        { expiresAt: later(day), lastSeenAt: ago(14 * day) },
        now,
      ),
    ).toBe(false);
  });

  it("最後に使われてから14日に満たなければ有効", () => {
    expect(
      isSessionActive(
        { expiresAt: later(day), lastSeenAt: ago(14 * day - 1) },
        now,
      ),
    ).toBe(true);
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
