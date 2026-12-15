// JST には夏時間がないので、時差は常に +9 時間
const jstOffsetMs = 9 * 60 * 60 * 1000;

/** 値の中の Date を、JST の ISO 8601 の文字列にした型。 */
export type WithJstDates<T> = T extends Date
  ? string
  : T extends readonly (infer U)[]
    ? WithJstDates<U>[]
    : T extends object
      ? { [K in keyof T]: WithJstDates<T[K]> }
      : T;

/**
 * 応答の本文の中の Date を、ミリ秒付きで +09:00 を付けた JST の ISO 8601（2027-01-01T00:30:00.000+09:00）にする。
 * Date をそのまま c.json に渡すと、UTC（末尾が Z）になる。
 */
export function withJstDates<T>(value: T): WithJstDates<T> {
  return convert(value) as WithJstDates<T>;
}

function convert(value: unknown): unknown {
  if (value instanceof Date) {
    return new Date(value.getTime() + jstOffsetMs)
      .toISOString()
      .replace("Z", "+09:00");
  }
  if (Array.isArray(value)) return value.map(convert);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, convert(item)]),
    );
  }
  return value;
}
