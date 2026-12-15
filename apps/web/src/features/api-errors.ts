import { ApiError } from "../api/client/api-fetch.ts";

const serverMessage = "Something went wrong on the server. Please try again.";

/**
 * 画面に出すエラーの文言。422 と 409 は API の errors を「項目名 メッセージ」の形で1件ずつ、
 * ほかはエラーの種類ごとに決まった1件にする。API のエラーでない例外は、サーバーのエラーと同じにする。
 */
export function errorMessages(error: unknown): string[] {
  if (!(error instanceof ApiError)) return [serverMessage];
  const { detail } = error;
  switch (detail.kind) {
    case "invalid":
      return Object.entries(detail.errors).flatMap(([key, messages]) =>
        messages.map((message) => `${key} ${message}`),
      );
    case "unauthorized":
      return ["Your session has expired. Please sign in again."];
    case "forbidden":
      return ["You do not have permission to do this."];
    case "not-found":
      return ["The page or item could not be found. It may have been deleted."];
    case "network":
      return ["Unable to connect to the server. Please try again."];
    case "server":
    case "bad-response":
      return [serverMessage];
  }
}

/** API が 401 を返したか。ログインしているはずの操作で返ったら、セッションが切れている。 */
export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.detail.kind === "unauthorized";
}
