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
import { articleQuery } from "../features/articles.ts";
import { commentsQuery } from "../features/comments.ts";
import { profileQuery } from "../features/profiles.ts";
import { tagsQuery } from "../features/tags.ts";
import { ArticlePage } from "../pages/article.tsx";
import { CreateEditorPage, EditEditorPage } from "../pages/editor.tsx";
import { ErrorPage } from "../pages/error-page.tsx";
import {
  validateFeedSearch,
  validatePageSearch,
} from "../pages/home-search.ts";
import { HomePage, homeListQuery, type HomeView } from "../pages/home.tsx";
import { LoginPage } from "../pages/login.tsx";
import {
  ProfilePage,
  profileListQuery,
  type ProfileTab,
} from "../pages/profile.tsx";
import { RouteError } from "../pages/route-error.tsx";
import { SettingsPage } from "../pages/settings.tsx";
import { Header } from "./header.tsx";
import { useSignOutOnUnauthorized } from "./sign-out-on-unauthorized.ts";

interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: function Root() {
    const { state } = useAuth();
    useSignOutOnUnauthorized();
    const pathname = useRouterState({ select: (s) => s.location.pathname });
    if (pathname === errorPath) return <Outlet />;
    if (state === "loading") return null;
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

/**
 * ホームの一覧と Popular Tags を並べて読み始める。
 * Your Feed の一覧だけはここで読まず、RequireAuth の内側の画面で読む。loader は認証状態が決まる前に走るので、
 * ここで読むと未ログインのときに 401 でルートのエラーになり、`/login` へ移れない。
 */
async function loadHome(
  queryClient: QueryClient,
  view: HomeView,
  page: number | undefined,
): Promise<void> {
  await Promise.all([
    queryClient.ensureQueryData(tagsQuery),
    view.kind === "feed"
      ? undefined
      : queryClient.ensureQueryData(homeListQuery(view, page)),
  ]);
}

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  validateSearch: validateFeedSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    loadHome(
      context.queryClient,
      deps.feed === "following" ? { kind: "feed" } : { kind: "global" },
      deps.page,
    ),
  component: function Home() {
    const { feed, page } = homeRoute.useSearch();
    return feed === "following" ? (
      <RequireAuth>
        <HomePage view={{ kind: "feed" }} page={page} />
      </RequireAuth>
    ) : (
      <HomePage view={{ kind: "global" }} page={page} />
    );
  },
});

const tagRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tag/$tag",
  validateSearch: validatePageSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, params, deps }) =>
    loadHome(context.queryClient, { kind: "tag", tag: params.tag }, deps.page),
  component: function Tag() {
    const { tag } = tagRoute.useParams();
    const { page } = tagRoute.useSearch();
    return <HomePage view={{ kind: "tag", tag }} page={page} />;
  },
});

const articleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/article/$slug",
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(articleQuery(params.slug)),
      context.queryClient.ensureQueryData(commentsQuery(params.slug)),
    ]);
  },
  component: function Article() {
    const { slug } = articleRoute.useParams();
    return <ArticlePage slug={slug} />;
  },
});

async function loadProfile(
  queryClient: QueryClient,
  username: string,
  tab: ProfileTab,
  page: number | undefined,
): Promise<void> {
  await Promise.all([
    queryClient.ensureQueryData(profileQuery(username)),
    queryClient.ensureQueryData(profileListQuery(username, tab, page)),
  ]);
}

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/profile/$username",
  validateSearch: validatePageSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, params, deps }) =>
    loadProfile(context.queryClient, params.username, "articles", deps.page),
  component: function Profile() {
    const { username } = profileRoute.useParams();
    const { page } = profileRoute.useSearch();
    return <ProfilePage username={username} tab="articles" page={page} />;
  },
});

const profileFavoritesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/profile/$username/favorites",
  validateSearch: validatePageSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, params, deps }) =>
    loadProfile(context.queryClient, params.username, "favorites", deps.page),
  component: function ProfileFavorites() {
    const { username } = profileFavoritesRoute.useParams();
    const { page } = profileFavoritesRoute.useSearch();
    return <ProfilePage username={username} tab="favorites" page={page} />;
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
  component: () => (
    <RequireAuth>
      <SettingsPage />
    </RequireAuth>
  ),
});

const editorCreateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/editor",
  component: () => (
    <RequireAuth>
      <CreateEditorPage />
    </RequireAuth>
  ),
});

const editorEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/editor/$slug",
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(articleQuery(params.slug));
  },
  component: function EditorEdit() {
    const { slug } = editorEditRoute.useParams();
    return (
      <RequireAuth>
        <EditEditorPage slug={slug} />
      </RequireAuth>
    );
  },
});

export function createRouter(queryClient: QueryClient) {
  return createTanStackRouter({
    routeTree: rootRoute.addChildren([
      homeRoute,
      tagRoute,
      articleRoute,
      profileRoute,
      profileFavoritesRoute,
      errorRoute,
      loginRoute,
      settingsRoute,
      editorCreateRoute,
      editorEditRoute,
    ]),
    context: { queryClient },
    defaultPreload: "intent",
    defaultErrorComponent: RouteError,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createRouter>;
  }
}
