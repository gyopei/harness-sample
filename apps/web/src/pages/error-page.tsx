/** 画面の代わりに出すエラー画面。再読み込みのボタンでアプリを読み込み直す。 */
export function ErrorPage({ message }: { message: string }) {
  return (
    <div className="error-page container page">
      <h1>Something went wrong</h1>
      <p>{message}</p>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => window.location.reload()}
      >
        Reload
      </button>
    </div>
  );
}
