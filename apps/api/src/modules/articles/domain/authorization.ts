/** 記事を更新、削除できるか。著者だけができる。 */
export function canChangeArticle(userId: number, authorId: number): boolean {
  return userId === authorId;
}
