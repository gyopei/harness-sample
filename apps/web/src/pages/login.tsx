import { useEffect } from "react";

const startLoginPath = "/api/auth/login";

/** SC-02。入力欄は持たず、ログインと新規登録は IdP の画面で行う。 */
export function LoginPage({ error }: { error: "login_failed" | undefined }) {
  useEffect(() => {
    // fetch ではなく画面ごと移る。api が IdP へリダイレクトする
    if (error === undefined) window.location.assign(startLoginPath);
  }, [error]);

  if (error === undefined) return null;

  return (
    <div className="auth-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-6 offset-md-3 col-xs-12">
            <h1 className="text-xs-center">Sign in</h1>
            <ul className="error-messages">
              <li>login failed</li>
            </ul>
            <a
              className="btn btn-lg btn-primary pull-xs-right"
              href={startLoginPath}
            >
              Sign in
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
