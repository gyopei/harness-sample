/** user がコメントを削除できるか。削除できるのはコメントの投稿者だけ。 */
export function canDeleteComment(
  user: { username: string } | null,
  comment: { author: { username: string } },
): boolean {
  return user !== null && user.username === comment.author.username;
}
