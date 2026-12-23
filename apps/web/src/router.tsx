import { createRootRoute, createRoute, createRouter, Outlet } from "@tanstack/react-router"

import Home from "@/pages/home/page"
import NotFound from "@/pages/result/404/page"

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
})

function RootLayout() {
  return <Outlet />
}

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: Home,
})

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/home",
  component: Home,
})

const routeTree = rootRoute.addChildren([indexRoute, homeRoute])

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
