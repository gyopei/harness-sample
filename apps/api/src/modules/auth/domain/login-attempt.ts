/** ログインを始めてから、IdP から戻るまでに許す時間（10分）。 */
export const loginAttemptLifetimeMs = 10 * 60 * 1000;

/** コールバックの state が、ログインを始めたときの照合値と合い、期限の前なら、ログインを完了できる。 */
export function canCompleteLogin(
  attempt: { state: string; expiresAt: Date },
  state: string | undefined,
  now: Date,
): boolean {
  return state === attempt.state && now.getTime() < attempt.expiresAt.getTime();
}
