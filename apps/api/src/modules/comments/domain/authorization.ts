/** コメントを削除できるか。投稿者だけができる。記事の著者でも、他人のコメントは削除できない。 */
export function canDeleteComment(userId: number, authorId: number): boolean {
  return userId === authorId;
}
