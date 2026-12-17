import { createRouter } from "@tanstack/react-router"
import { routeTree } from "./routeTree.gen"

export const getRouter = () => {
  return createRouter({
    routeTree,
    context: {},
    defaultPreload: "intent",
    defaultNotFoundComponent: () => (
      <div className="flex min-h-screen items-center justify-center bg-[#090a0f] text-slate-300">
        Page not found
      </div>
    ),
  })
}
