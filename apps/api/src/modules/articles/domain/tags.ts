/** tagList の同じ名前を、最初の位置の1つにまとめる。名前は比べる前に変えない（大文字と小文字、全角と半角を区別する）。 */
export function uniqueTags(tagList: readonly string[]): string[] {
  return [...new Set(tagList)];
}
