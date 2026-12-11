import { expect, it } from "vitest";
import { formatDate } from "../../src/components/date.ts";

it("API の日時を、月の名前、日、年の形にする", () => {
  // 実行環境の時差で日付がずれないように、その環境の時刻で 12月9日の正午を作る
  const iso = new Date(2026, 11, 9, 12).toISOString();

  expect(formatDate(iso)).toBe("December 9, 2026");
});
