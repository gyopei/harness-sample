import { errorMessages } from "./api-errors.ts";

/** API の呼び出しの失敗を `ul.error-messages` に並べる。error が null なら何も出さない。 */
export function ErrorMessages({ error }: { error: unknown }) {
  if (error === null || error === undefined) return null;
  return (
    <ul className="error-messages">
      {errorMessages(error).map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
}
