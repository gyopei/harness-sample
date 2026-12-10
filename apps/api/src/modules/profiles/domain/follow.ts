/** フォローできるか。自分自身はフォローできない。 */
export function canFollow(followerId: number, followeeId: number): boolean {
  return followerId !== followeeId;
}
