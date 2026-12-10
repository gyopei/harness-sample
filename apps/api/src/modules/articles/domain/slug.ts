const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";

/** slug のランダムな部分に使う乱数のバイト数。1バイトから1文字を作る。 */
export const slugRandomBytes = 8;

/**
 * 記事の slug を、タイトルを小文字のケバブケースにしたものと、乱数から作った英小文字と数字の8文字をハイフンでつないで作る。
 * 文字（日本語なども含む。濁点などの結合文字も文字に含める）と数字以外の並びはハイフン1つにし、前後からは除く。文字と数字が1つもなければ、8文字だけにする。
 */
export function slugFromTitle(title: string, random: Uint8Array): string {
  if (random.length !== slugRandomBytes) {
    throw new Error(`乱数は ${slugRandomBytes} バイト渡す`);
  }
  const suffix = Array.from(
    random,
    (byte) => alphabet[byte % alphabet.length],
  ).join("");
  const kebab = title
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return kebab === "" ? suffix : `${kebab}-${suffix}`;
}
