const touchIntervalMs = 60 * 60 * 1000;

/** セッションが使えるか。有効期限を過ぎたものは使えない。 */
export function isSessionActive(
  session: { expiresAt: Date },
  now: Date,
): boolean {
  return now.getTime() < session.expiresAt.getTime();
}

/** 最終アクセス日時を書き込むか。書き込みは1時間に1回までにする。 */
export function shouldTouchSession(lastSeenAt: Date, now: Date): boolean {
  return now.getTime() - lastSeenAt.getTime() >= touchIntervalMs;
}
