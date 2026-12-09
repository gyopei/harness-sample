const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";

/** ユーザー名のランダムな部分に使う乱数のバイト数。1バイトから1文字を作る。 */
export const usernameRandomBytes = 8;

/** 初めてログインしたユーザーの名前を、`user-` と、乱数から作った英小文字と数字の8文字にする。メールアドレスから作らないのは、ユーザー名が公開されるため。 */
export function usernameFromRandom(random: Uint8Array): string {
  if (random.length !== usernameRandomBytes) {
    throw new Error(`乱数は ${usernameRandomBytes} バイト渡す`);
  }
  return `user-${Array.from(random, (byte) => alphabet[byte % alphabet.length]).join("")}`;
}
