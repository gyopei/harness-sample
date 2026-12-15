import { ErrorMessages } from "../features/error-messages.tsx";

/** 画面のデータを読めなかったときに、画面の代わりに出す。ヘッダーは残す。 */
export function RouteError({ error }: { error: unknown }) {
  return (
    <div className="container page">
      <ErrorMessages error={error} />
    </div>
  );
}
