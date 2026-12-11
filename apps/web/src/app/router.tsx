import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter as createTanStackRouter,
  Navigate,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import { RequireAuth, useAuth } from "../auth/auth.tsx";
import { ErrorPage } from "../pages/error-page.tsx";
import { LoginPage } from "../pages/login.tsx";
import { Header } from "./header.tsx";

interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: function Root() {
    const { state } = useAuth();
    const pathname = useRouterState({ select: (s) => s.location.pathname });
    if (pathname === errorPath) return <Outlet />;
    if (state === "unavailable") return <Navigate to={errorPath} replace />;
    return (
      <>
        <Header />
        <Outlet />
      </>
    );
  },
});

export const errorPath = "/error";

const errorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: errorPath,
  component: ErrorPage,
});

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  validateSearch: (search): { feed?: "following" } =>
    search.feed === "following" ? { feed: "following" } : {},
  component: function Home() {
    const { feed } = homeRoute.useSearch();
    return feed === "following" ? <RequireAuth>{null}</RequireAuth> : null;
  },
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  validateSearch: (search): { error?: "login_failed" } =>
    search.error === "login_failed" ? { error: "login_failed" } : {},
  component: function Login() {
    const { error } = loginRoute.useSearch();
    return <LoginPage error={error} />;
  },
});

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/settings",
  component: () => <RequireAuth>{null}</RequireAuth>,
});

const editorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/editor",
  component: () => <RequireAuth>{null}</RequireAuth>,
});

export function createRouter(queryClient: QueryClient) {
  return createTanStackRouter({
    routeTree: rootRoute.addChildren([
      homeRoute,
      errorRoute,
      loginRoute,
      settingsRoute,
      editorRoute,
    ]),
    context: { queryClient },
    defaultPreload: "intent",
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createRouter>;
  }
}
