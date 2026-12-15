import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  ["UTC", "2027-01-01T00:30:00.000+09:00"],
  ["UTC", "2026-12-31T15:30:00.000Z"],
  ["America/Los_Angeles", "2027-01-01T00:30:00.000+09:00"],
  ["America/Los_Angeles", "2026-12-31T15:30:00.000Z"],
])(
  "実行環境のタイムゾーンが %s でも、API の日時（%s）を JST の日付で、月の名前、日、年の形にする",
  async (timeZone, iso) => {
    vi.stubEnv("TZ", timeZone);
    const { formatDate } = await import("../../src/components/date.ts");

    expect(formatDate(iso)).toBe("January 1, 2027");
  },
);
