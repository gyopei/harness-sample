import { createHash, randomBytes } from "node:crypto";

/** 推測できないセッションID（32バイトの乱数を base64url にしたもの）を作る。Cookie に入れて渡す。 */
export function generateSessionId(): string {
  return randomBytes(32).toString("base64url");
}

/** セッションIDの SHA-256 を返す。DB にはセッションIDそのものではなく、これを保存する。 */
export function hashSessionId(id: string): Buffer {
  return createHash("sha256").update(id).digest();
}
