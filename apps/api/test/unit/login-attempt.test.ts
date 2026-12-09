import { describe, expect, it } from "vitest";
import {
  canCompleteLogin,
  loginAttemptExpiresAt,
} from "../../src/modules/auth/domain/login-attempt.ts";

const now = new Date("2026-12-09T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const later = (ms: number) => new Date(now.getTime() + ms);

describe("loginAttemptExpiresAt", () => {
  it("始めてから10分で切れる", () => {
    expect(loginAttemptExpiresAt(now)).toEqual(later(10 * 60 * 1000));
  });
});

describe("canCompleteLogin", () => {
  const attempt = { state: "s1", expiresAt: later(1) };

  it("state が合い、期限の前なら完了できる", () => {
    expect(canCompleteLogin(attempt, "s1", now)).toBe(true);
  });

  it("state が合わなければ完了できない", () => {
    expect(canCompleteLogin(attempt, "s2", now)).toBe(false);
  });

  it("state がなければ完了できない", () => {
    expect(canCompleteLogin(attempt, undefined, now)).toBe(false);
  });

  it("期限を過ぎていれば完了できない", () => {
    expect(canCompleteLogin({ ...attempt, expiresAt: ago(1) }, "s1", now)).toBe(
      false,
    );
  });

  it("期限ちょうどなら完了できない", () => {
    expect(canCompleteLogin({ ...attempt, expiresAt: now }, "s1", now)).toBe(
      false,
    );
  });
});
