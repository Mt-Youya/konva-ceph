import { createRootRoute, createRoute, createRouter, Outlet } from "@tanstack/react-router"
import { lazy, Suspense } from "react"

import Home from "@/pages/home/page"
import NotFound from "@/pages/result/404/page"

const DemoPage = lazy(() => import("@/pages/demo/page"))

function RootLayout() {
  return <Outlet />
}

function DemoRouteView() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-[#06090F] text-sm text-slate-300">
          正在加载头影测量算法演示剧场...
        </div>
      }
    >
      <DemoPage />
    </Suspense>
  )
}

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
})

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

const demoRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/demo",
  component: DemoRouteView,
})

const routeTree = rootRoute.addChildren([indexRoute, homeRoute, demoRoute])

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
