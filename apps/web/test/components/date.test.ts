import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each(["UTC", "America/Los_Angeles"])(
  "実行環境のタイムゾーンが %s でも、API の日時を JST の日付で、月の名前、日、年の形にする",
  async (timeZone) => {
    vi.stubEnv("TZ", timeZone);
    const { formatDate } = await import("../../src/components/date.ts");

    expect(formatDate("2027-01-01T00:30:00.000+09:00")).toBe("January 1, 2027");
  },
);
