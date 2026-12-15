import { type FormEvent, useState } from "react";
import { useAuth } from "../auth/auth.tsx";
import { ApiError } from "../features/articles.ts";
import { useLogout, useUpdateCurrentUser } from "../features/user.ts";
import { updateUserRequest } from "./settings-form.ts";

/** SC-04。メールアドレスとパスワードは IdP で管理するので、メールアドレスは表示だけする。ログイン済みで開く。 */
export function SettingsPage() {
  const { user } = useAuth();
  const update = useUpdateCurrentUser();
  const logout = useLogout();
  const [username, setUsername] = useState(user?.username ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");

  const errors =
    update.error instanceof ApiError && update.error.detail.kind === "invalid"
      ? update.error.detail.errors
      : null;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    update.mutate(updateUserRequest({ username, bio }));
  };

  return (
    <div className="settings-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-6 offset-md-3 col-xs-12">
            <h1 className="text-xs-center">Your Settings</h1>
            {errors && (
              <ul className="error-messages">
                {Object.entries(errors).flatMap(([key, msgs]) =>
                  msgs.map((msg) => (
                    <li key={`${key}-${msg}`}>
                      {key} {msg}
                    </li>
                  )),
                )}
              </ul>
            )}
            <form onSubmit={submit}>
              <fieldset>
                <fieldset className="form-group">
                  <input
                    name="username"
                    className="form-control form-control-lg"
                    type="text"
                    placeholder="Your Name"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </fieldset>
                <fieldset className="form-group">
                  <textarea
                    name="bio"
                    className="form-control form-control-lg"
                    rows={8}
                    placeholder="Short bio about you"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </fieldset>
                <fieldset className="form-group">
                  <input
                    name="email"
                    className="form-control form-control-lg"
                    type="email"
                    placeholder="Email"
                    value={user?.email ?? ""}
                    readOnly
                  />
                </fieldset>
                <button
                  type="submit"
                  className="btn btn-lg btn-primary pull-xs-right"
                  disabled={update.isPending}
                >
                  Update Settings
                </button>
              </fieldset>
            </form>
            <hr />
            <button
              type="button"
              className="btn btn-outline-danger"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              Or click here to logout.
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
