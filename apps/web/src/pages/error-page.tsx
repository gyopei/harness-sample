/** 画面では解決できないエラーのときに移る画面（/error）。api を呼ばない。Back to home はページごと読み込み直し、起動時の確かめをやり直す。 */
export function ErrorPage() {
  return (
    <div className="error-page container page">
      <h1>Something went wrong</h1>
      <p>Could not reach the server. Please try again in a moment.</p>
      <a className="btn btn-primary" href="/">
        Back to home
      </a>
    </div>
  );
}
