import { expect, it } from "vitest";
import { formatDate } from "../../src/components/date.ts";

it("API の日時を、月の名前、日、年の形にする", () => {
  // 時差で日付がずれないように、UTC の正午にする
  expect(formatDate("2026-12-09T12:00:00.000Z")).toBe("December 9, 2026");
});
