import { createRouter } from "@tanstack/react-router"
import { routeTree } from "./routeTree.gen"

export const getRouter = () => {
  return createRouter({
    routeTree,
    context: {},
    defaultPreload: "intent",
    defaultNotFoundComponent: () => (
      <div className="flex min-h-screen items-center justify-center bg-bg-canvas text-text-secondary">
        Page not found
      </div>
    ),
  })
}
