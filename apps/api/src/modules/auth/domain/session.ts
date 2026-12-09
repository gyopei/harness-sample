/** セッションは、ログインしてから7日で切れる。使っても延ばさない。 */
export const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;

/** セッションが使えるか。有効期限を過ぎたものは使えない。 */
export function isSessionActive(
  session: { expiresAt: Date },
  now: Date,
): boolean {
  return now.getTime() < session.expiresAt.getTime();
}
