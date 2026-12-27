import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from "bun:test"
import { Elysia } from "elysia"
import * as errors from "@/features/error"
import { auth } from "@/lib/auth"
import * as projects from "./features/projects/service"
import * as projectAccess from "./libs/project-access"
import { hfVideosRoutes } from "./routes"

const PROJECT = "00000000-0000-4000-8000-000000000001"

const state = {
  session: null as null | {
    user: { id: string }
    session: { activeOrganizationId: string | null }
  },
  listedFor: [] as string[],
  accessChecks: [] as string[],
}

// Spies, unlike mock.module, are undone before the next test file runs.
function installSpies() {
  spyOn(auth.api, "getSession").mockImplementation(
    (async () => state.session) as unknown as typeof auth.api.getSession,
  )
  spyOn(projectAccess, "assertHfProjectAccess").mockImplementation(
    async (userId, projectId) => {
      state.accessChecks.push(`${userId}:${projectId}`)
      throw new errors.Forbidden("Not a member of this organization")
    },
  )
  spyOn(projects, "listProjects").mockImplementation(async (organizationId) => {
    state.listedFor.push(organizationId)
    return []
  })
}

const app = new Elysia()
  .error({
    Unauthorized: errors.Unauthorized,
    Forbidden: errors.Forbidden,
    BadRequest: errors.BadRequest,
  })
  .onError(({ code, set }) => {
    const statuses: Record<string, number> = {
      Unauthorized: 401,
      Forbidden: 403,
      BadRequest: 400,
    }
    set.status = statuses[String(code)] ?? 500
    return { code }
  })
  .use(hfVideosRoutes)

const call = (method: string, path: string) =>
  app.handle(
    new Request(`http://localhost${path}`, {
      method,
      ...(["GET", "HEAD"].includes(method)
        ? {}
        : {
            body: "{}",
            headers: { "Content-Type": "application/json" },
          }),
    }),
  )

const routes = hfVideosRoutes.routes
  .filter((route) => route.path.startsWith("/hf-videos"))
  .map((route) => ({
    method: route.method,
    path: route.path
      .replace(":projectId", PROJECT)
      .replace(/:[a-zA-Z]+/g, "anything"),
    perProject: route.path.includes(":projectId"),
  }))

describe("hf-videos routes", () => {
  beforeEach(() => {
    installSpies()
    state.session = null
    state.listedFor = []
    state.accessChecks = []
  })
  afterAll(() => mock.restore())

  it("refuses every route when signed out", async () => {
    expect(routes.length).toBeGreaterThan(20)
    for (const route of routes) {
      const response = await call(route.method, route.path)
      expect(`${route.path} ${response.status}`).toBe(`${route.path} 401`)
    }
  })

  it("checks access on every project route", async () => {
    state.session = {
      user: { id: "user-1" },
      session: { activeOrganizationId: "org-1" },
    }
    for (const route of routes.filter((r) => r.perProject)) {
      const response = await call(route.method, route.path)
      expect(`${route.path} ${response.status}`).toBe(`${route.path} 403`)
      expect(state.accessChecks.pop()).toBe(`user-1:${PROJECT}`)
    }
  })

  it("lists only the active organization's projects", async () => {
    state.session = {
      user: { id: "user-1" },
      session: { activeOrganizationId: "org-1" },
    }
    expect((await call("GET", "/hf-videos/projects")).status).toBe(200)
    expect(state.listedFor).toEqual(["org-1"])
  })
})
