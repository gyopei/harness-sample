import { Link } from "@tanstack/react-router";
import { useAuth } from "../auth/auth.tsx";

const active = { className: "active" };

export function Header() {
  const { state, user } = useAuth();

  return (
    <nav className="navbar navbar-light">
      <div className="container">
        <Link className="navbar-brand" to="/">
          conduit
        </Link>
        <ul className="nav navbar-nav pull-xs-right">
          <li className="nav-item">
            <Link
              className="nav-link"
              to="/"
              activeProps={active}
              activeOptions={{ exact: true, includeSearch: false }}
            >
              Home
            </Link>
          </li>
          {state === "unauthenticated" && (
            <li className="nav-item">
              <Link className="nav-link" to="/login" activeProps={active}>
                Sign in
              </Link>
            </li>
          )}
          {state === "unavailable" && (
            <li className="nav-item">
              <span className="nav-link">Connecting</span>
            </li>
          )}
          {state === "authenticated" && user !== null && (
            <>
              <li className="nav-item">
                <Link className="nav-link" to="/editor" activeProps={active}>
                  <i className="ion-compose"></i>&nbsp;New Article
                </Link>
              </li>
              <li className="nav-item">
                <Link className="nav-link" to="/settings" activeProps={active}>
                  <i className="ion-gear-a"></i>&nbsp;Settings
                </Link>
              </li>
              <li className="nav-item">
                <a className="nav-link" href={`/profile/${user.username}`}>
                  <img src="/default-avatar.svg" className="user-pic" alt="" />
                  {user.username}
                </a>
              </li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
}
