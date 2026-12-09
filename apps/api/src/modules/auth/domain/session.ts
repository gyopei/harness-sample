/** セッションが使えるか。有効期限を過ぎたものは使えない。 */
export function isSessionActive(
  session: { expiresAt: Date },
  now: Date,
): boolean {
  return now.getTime() < session.expiresAt.getTime();
}
