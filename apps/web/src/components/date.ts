const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

/** API の日時（ISO 8601）を、画面に出す日付（December 9, 2026）にする。 */
export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}
