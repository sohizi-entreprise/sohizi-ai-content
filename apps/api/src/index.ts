import "./instrumentation"
import { forceFlushTracing } from "./instrumentation"
import {
  captureUnexpectedError,
  flushSentry,
  setSentryHttpErrorStatus,
  setSentryHttpRoute,
} from "./sentry"
import { Elysia } from "elysia"
import { swagger } from "@elysiajs/swagger"
import * as routes from "./features"
import * as errors from "./features/error"
import { cors } from "@elysiajs/cors"
import { inngest, functions } from "@/lib/inngest"
import { serve } from "inngest/bun"
import { appOrigins } from "@/lib/app-origins"
import { auth } from "@/lib/auth"
import { analyticsConsentRoutes } from "@/features/analytics-consent"
import { launchGateRoutes } from "@/features/launch-gate"
import { InsufficientCreditsError } from "@/features/billing"
import { stripeWebhookRoutes } from "@/features/billing/stripe"
import { NameConflictError } from "@/features/skill-market"
import { waitForActiveAgentRuns } from "@/features/chat/service"
import { drainHfVideoChatRuns, hfVideosRoutes } from "./hf-videos"

const corsConfig = {
  origin: [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    ...appOrigins(),
    process.env.FRONTEND_URL?.replace("//app.", "//www."),
  ].filter((value): value is string => Boolean(value)),
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "Last-Event-ID",
    "Accept",
    "Cache-Control",
    "sentry-trace",
    "baggage",
    "x-promo-code",
  ],
  credentials: true,
}

const betterAuthPlugin = new Elysia({ name: "better-auth" })
  .mount(auth.handler)
  .macro({
    auth: {
      async resolve({ status, request: { headers } }) {
        const session = await auth.api.getSession({ headers })
        if (!session) return status(401)
        return {
          user: session.user,
          session: session.session,
        }
      },
    },
  })

const handler = serve({
  client: inngest,
  functions,
})

const inngestHandler = new Elysia().all(
  "/api/inngest",
  ({ request }: { request: Request }) => handler(request),
)

let isShuttingDown = false

const app = new Elysia()
  .onRequest(({ set }) => {
    if (isShuttingDown) {
      set.status = 503
      set.headers["Connection"] = "close"
      return new Response(
        JSON.stringify({ error: "Server is shutting down, please retry." }),
        {
          status: 503,
          headers: {
            "Content-Type": "application/json",
            Connection: "close",
          },
        },
      )
    }
  })
  .use(cors(corsConfig))
  .use(betterAuthPlugin)
  .onTransform(({ request, route }) => {
    if (route) {
      setSentryHttpRoute(request.method, route)
      return
    }
    const pathname = new URL(request.url).pathname
    if (pathname.startsWith("/api/auth/")) {
      setSentryHttpRoute(request.method, pathname)
    }
  })
  .error({ ...errors, InsufficientCreditsError, NameConflictError })
  .onError(({ code, error, request, route }) => {
    const url = new URL(request.url)
    if (route) {
      setSentryHttpRoute(request.method, route)
    }
    switch (code) {
      case "BadRequest":
      case "Conflict":
      case "Forbidden":
      case "Unauthorized":
      case "NotFound":
      case "TooManyRequests":
        if (
          error instanceof errors.BadRequest ||
          error instanceof errors.Conflict ||
          error instanceof errors.Forbidden ||
          error instanceof errors.Unauthorized ||
          error instanceof errors.NotFound ||
          error instanceof errors.TooManyRequests
        ) {
          setSentryHttpErrorStatus(error.status)
          return error.toResponse()
        }
        return error
      case "InsufficientCreditsError": {
        const res = (error as InsufficientCreditsError).toResponse()
        setSentryHttpErrorStatus(res.status)
        return res
      }
      case "NameConflictError": {
        const res = (error as NameConflictError).toResponse()
        setSentryHttpErrorStatus(res.status)
        return res
      }
      case "InternalServerError":
        setSentryHttpErrorStatus(500)
        captureUnexpectedError(error, {
          service: "api",
          route,
          method: request.method,
          error_code: String(code),
          request_id: request.headers.get("x-request-id") ?? undefined,
        })
        return error instanceof errors.InternalServerError
          ? error.toResponse()
          : error
      case "VALIDATION":
        setSentryHttpErrorStatus(400)
        return new errors.BadRequest(error.message)
      default:
        setSentryHttpErrorStatus(500)
        captureUnexpectedError(error, {
          service: "api",
          route,
          method: request.method,
          error_code: String(code),
          request_id: request.headers.get("x-request-id") ?? undefined,
        })
        console.error(`[${code}] ${request.method} ${url.pathname}\n`, error)
        return Response.json(
          {
            error: "Oops! Something went wrong.",
            code: 500,
          },
          {
            status: 500,
          },
        )
    }
  })
  .use(
    swagger({
      path: "/docs",
      documentation: {
        info: { title: "My API", version: "1.0.0" },
        tags: [{ name: "greeting", description: "Greeting endpoints" }],
      },
    }),
  )
  .use(inngestHandler)
  .get("/", () => "Welcome to Sohizi Labs API")
  .use(analyticsConsentRoutes)
  .use(launchGateRoutes)
  .use(routes.promoLinkRoutes)
  .use(routes.projectRoutes)
  .use(routes.fileSystemRoutes)
  .use(routes.chatRoutes)
  .use(routes.mediaEngineRoutes)
  .use(routes.publicTopUpPricingRoutes)
  .use(stripeWebhookRoutes)
  .use(routes.billingRoutes)
  .use(routes.videoEditorRoutes)
  .use(routes.generationRequestRoutes)
  .use(routes.modelsRoutes)
  .use(routes.skillMarketRoutes)
  .use(routes.feedbackRoutes)
  .use(routes.adminRoutes)
  .use(hfVideosRoutes)
  .listen({
    port: 3030,
    hostname: "0.0.0.0",
    idleTimeout: 255,
  })

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
)

const shutdown = async (signal: string) => {
  if (isShuttingDown) return
  isShuttingDown = true
  console.log(
    `[api] Received ${signal}, rejecting new requests and draining in-flight requests...`,
  )
  try {
    // stop(false) closes the listening socket and idle keep-alive connections
    // immediately while waiting for all active in-flight HTTP requests/streams
    // and detached background agent runs to finish cleanly.
    await Promise.all([
      app.stop(false),
      waitForActiveAgentRuns(),
      drainHfVideoChatRuns(),
    ])
    await Promise.allSettled([flushSentry(), forceFlushTracing()])
    console.log(
      "[api] All in-flight requests and agent runs completed. Exiting.",
    )
    process.exit(0)
  } catch (error) {
    console.error("[api] Error during graceful shutdown:", error)
    process.exit(1)
  }
}

process.on("SIGTERM", () => void shutdown("SIGTERM"))
process.on("SIGINT", () => void shutdown("SIGINT"))
