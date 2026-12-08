import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter as createTanStackRouter,
  Outlet,
} from "@tanstack/react-router";

interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
});

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () => null,
});

/** ルートを組み立てる。loader は context の queryClient で先に読み始める。 */
export function createRouter(queryClient: QueryClient) {
  return createTanStackRouter({
    routeTree: rootRoute.addChildren([homeRoute]),
    context: { queryClient },
    defaultPreload: "intent",
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createRouter>;
  }
}
