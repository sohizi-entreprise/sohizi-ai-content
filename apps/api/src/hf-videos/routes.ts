import { Elysia, sse } from "elysia"
import type { z } from "zod"
import * as errors from "@/features/error"
import { authMiddleware } from "@/lib/auth-middleware"
import { assertOrgMember, requireActiveOrganization } from "@/lib/authorize"
import { toProjectBundleView } from "./features/agent-harness"
import {
  cancelChatRun,
  getChatMessages,
  listActiveRuns,
  listProjectChats,
  startChatRun,
  startChatRunInputSchema,
  streamChannelEvents,
  tryAcquireEventStreamSlot,
} from "./features/chat-runs"
import {
  completeUploadSchema,
  createUploadUrlSchema,
} from "./features/assets/model"
import { listProjectAssets } from "./features/assets/repository"
import {
  completeAssetUpload,
  createAssetUploadUrl,
} from "./features/assets/service"
import { addFontSchema, listFontsQuerySchema } from "./features/fonts/model"
import { addFontToProject, searchFonts } from "./features/fonts/service"
import {
  importStockSchema,
  searchStockQuerySchema,
} from "./features/stock/model"
import { importStockItem, searchStock } from "./features/stock/service"
import { createHfProjectInputSchema } from "./features/projects/model"
import {
  hfDocumentTypeSchema,
  upsertHfDocumentBodySchema,
} from "./features/documents/model"
import {
  getDocumentVersion,
  getProjectDocument,
  listDocumentVersions,
  listProjectDocuments,
  restoreDocumentVersion,
  writeDocument,
} from "./features/documents/service"
import {
  createProjectService,
  getProjectBundle,
  listProjects,
  requireProject,
  requireProjectBundle,
} from "./features/projects/service"
import {
  updateHfProjectInputSchema,
  upsertHfClipsBatchSchema,
} from "./features/timeline/model"
import {
  deleteClips,
  patchClip,
  recompileAndValidateProject,
  updateProjectSettings,
  upsertClips,
} from "./features/timeline/service"
import { patchClipFieldsSchema } from "./features/agent-harness/tools/timeline/schema"
import { createReferenceSchema } from "./features/references/model"
import { listProjectReferences } from "./features/references/repository"
import { createProjectReference } from "./features/references/service"
import { assertHfProjectAccess } from "./libs/project-access"

function parseDocumentType(type: string) {
  const parsed = hfDocumentTypeSchema.safeParse(type)
  if (!parsed.success) {
    throw new errors.BadRequest(
      parsed.error.issues.map((issue) => issue.message).join(". "),
    )
  }
  return parsed.data
}

function parseInput<T extends z.ZodType>(
  schema: T,
  input: unknown,
): z.infer<T> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) throw new errors.BadRequest(parsed.error.message)
  return parsed.data
}

export const hfVideosRoutes = new Elysia({ prefix: "/hf-videos" })
  .use(authMiddleware)
  // One gate for every project route, so a new route cannot forget it.
  .onBeforeHandle(async ({ params, user }) => {
    const { projectId } = (params ?? {}) as { projectId?: string }
    if (projectId) await assertHfProjectAccess(user.id, projectId)
  })
  .get("/projects", async ({ session }) => {
    const projects = await listProjects(requireActiveOrganization(session))
    return { projects }
  })
  .post("/projects", async ({ body, user, session }) => {
    const parsed = createHfProjectInputSchema.safeParse(body)
    if (!parsed.success) {
      throw new errors.BadRequest(parsed.error.message)
    }

    const organizationId = requireActiveOrganization(session)
    await assertOrgMember(user.id, organizationId)
    const bundle = await createProjectService(parsed.data, {
      userId: user.id,
      organizationId,
    })
    return toProjectBundleView(bundle)
  })
  .get("/projects/:projectId", async ({ params }) => {
    const bundle = await getProjectBundle(params.projectId)
    if (!bundle) {
      throw new errors.NotFound("HF Video project not found")
    }
    return toProjectBundleView(bundle)
  })
  .patch("/projects/:projectId", async ({ params, body }) => {
    const parsed = updateHfProjectInputSchema.safeParse(body)
    if (!parsed.success) {
      throw new errors.BadRequest(parsed.error.message)
    }

    await requireProjectBundle(params.projectId)
    const { bundle } = await updateProjectSettings(
      params.projectId,
      parsed.data,
    )
    return toProjectBundleView(bundle)
  })
  .post("/projects/:projectId/clips", async ({ params, body }) => {
    const parsed = upsertHfClipsBatchSchema.safeParse(body)
    if (!parsed.success) {
      throw new errors.BadRequest(parsed.error.message)
    }

    await requireProjectBundle(params.projectId)
    const { bundle } = await upsertClips(params.projectId, parsed.data.clips)
    return toProjectBundleView(bundle)
  })
  .patch("/projects/:projectId/clips/:clipKey", async ({ params, body }) => {
    const parsed = patchClipFieldsSchema.safeParse(body)
    if (!parsed.success) {
      throw new errors.BadRequest(parsed.error.message)
    }

    await requireProjectBundle(params.projectId)
    const { bundle } = await patchClip(params.projectId, {
      ...parsed.data,
      clipKey: params.clipKey,
    })
    return toProjectBundleView(bundle)
  })
  .delete("/projects/:projectId/clips/:clipKey", async ({ params }) => {
    await requireProjectBundle(params.projectId)
    const { bundle } = await deleteClips(params.projectId, [params.clipKey])
    return toProjectBundleView(bundle)
  })
  .post("/projects/:projectId/compile", async ({ params }) => {
    await requireProjectBundle(params.projectId)
    const { bundle } = await recompileAndValidateProject(params.projectId, {
      saveRevision: true,
      revisionLabel: "Manual recompile",
    })
    return toProjectBundleView(bundle)
  })
  .get("/projects/:projectId/documents", async ({ params }) => {
    await requireProject(params.projectId)
    const documents = await listProjectDocuments(params.projectId)
    return { documents }
  })
  .get("/projects/:projectId/references", async ({ params }) => {
    await requireProject(params.projectId)
    const references = await listProjectReferences(params.projectId)
    return { references }
  })
  .post("/projects/:projectId/references", async ({ params, body }) => {
    const input = parseInput(createReferenceSchema, body)
    await requireProject(params.projectId)
    const reference = await createProjectReference(params.projectId, input)
    return { reference }
  })
  .get("/projects/:projectId/assets", async ({ params }) => {
    await requireProject(params.projectId)
    const assets = await listProjectAssets(params.projectId)
    return { assets }
  })
  .post("/projects/:projectId/assets/upload-url", async ({ params, body }) => {
    const input = parseInput(createUploadUrlSchema, body)
    await requireProject(params.projectId)
    return createAssetUploadUrl(params.projectId, input)
  })
  .post(
    "/projects/:projectId/assets/upload-complete",
    async ({ params, body }) => {
      const input = parseInput(completeUploadSchema, body)
      await requireProject(params.projectId)
      const asset = await completeAssetUpload(params.projectId, input)
      return { asset }
    },
  )
  .post("/projects/:projectId/assets/stock", async ({ params, body }) => {
    const input = parseInput(importStockSchema, body)
    await requireProject(params.projectId)
    const asset = await importStockItem(params.projectId, input)
    return { asset }
  })
  .post("/projects/:projectId/assets/fonts", async ({ params, body }) => {
    const input = parseInput(addFontSchema, body)
    await requireProject(params.projectId)
    const asset = await addFontToProject(params.projectId, input.family)
    return { asset }
  })
  .get("/stock/search", async ({ query, user }) => {
    const input = parseInput(searchStockQuerySchema, query)
    return searchStock(input, user.id)
  })
  .get("/fonts", async ({ query }) => {
    const input = parseInput(listFontsQuerySchema, query)
    return searchFonts(input.q, input.page)
  })
  .get("/projects/:projectId/documents/:type", async ({ params }) => {
    await requireProject(params.projectId)
    const parsedType = hfDocumentTypeSchema.safeParse(params.type)
    if (!parsedType.success) {
      throw new errors.BadRequest(parsedType.error.message)
    }

    const document = await getProjectDocument(params.projectId, parsedType.data)
    if (!document) {
      throw new errors.NotFound(`Document "${parsedType.data}" not found`)
    }
    return { document }
  })
  .put("/projects/:projectId/documents/:type", async ({ params, body }) => {
    await requireProject(params.projectId)
    const parsedType = hfDocumentTypeSchema.safeParse(params.type)
    if (!parsedType.success) {
      throw new errors.BadRequest(parsedType.error.message)
    }

    const parsedBody = upsertHfDocumentBodySchema.safeParse(body)
    if (!parsedBody.success) {
      throw new errors.BadRequest(parsedBody.error.message)
    }

    const result = await writeDocument(params.projectId, {
      type: parsedType.data,
      content: parsedBody.data.content,
      strategy: "overwrite",
      author: "user",
      baseRevision: parsedBody.data.baseRevision,
    })
    if (result.status === "conflict") {
      return { document: result.document, conflict: true }
    }
    const document = await getProjectDocument(params.projectId, parsedType.data)
    if (!document) {
      throw new errors.NotFound(`Document "${parsedType.data}" not found`)
    }
    return { document, conflict: false }
  })
  .get("/projects/:projectId/documents/:type/versions", async ({ params }) => {
    await requireProject(params.projectId)
    const versions = await listDocumentVersions(
      params.projectId,
      parseDocumentType(params.type),
    )
    return { versions }
  })
  .get(
    "/projects/:projectId/documents/:type/versions/:versionId",
    async ({ params }) => {
      await requireProject(params.projectId)
      const version = await getDocumentVersion(
        params.projectId,
        parseDocumentType(params.type),
        params.versionId,
      )
      return { version }
    },
  )
  .post(
    "/projects/:projectId/documents/:type/versions/:versionId/restore",
    async ({ params }) => {
      await requireProject(params.projectId)
      const document = await restoreDocumentVersion(
        params.projectId,
        parseDocumentType(params.type),
        params.versionId,
      )
      return { document }
    },
  )
  .get("/projects/:projectId/chats", async ({ params, user }) => {
    const chats = await listProjectChats({
      projectId: params.projectId,
      userId: user.id,
    })
    return { chats }
  })
  .post("/projects/:projectId/chats", async ({ params, body, user, set }) => {
    const parsed = startChatRunInputSchema.safeParse(body)
    if (!parsed.success) {
      throw new errors.BadRequest(parsed.error.message)
    }

    const result = await startChatRun({
      projectId: params.projectId,
      userId: user.id,
      body: parsed.data,
    })
    set.status = 202
    return result
  })
  .get(
    "/projects/:projectId/chats/events",
    async function* ({ params, request, user, set }) {
      await requireProject(params.projectId)

      const slot = tryAcquireEventStreamSlot()
      if (!slot.acquired) {
        set.status = 503
        return Response.json(
          {
            error: "Too many active event streams, please retry shortly.",
            code: 503,
          },
          { status: 503 },
        )
      }

      set.headers["Content-Type"] = "text/event-stream"
      set.headers["Cache-Control"] = "no-cache, no-transform"
      set.headers["Connection"] = "keep-alive"
      set.headers["X-Accel-Buffering"] = "no"

      try {
        for await (const frame of streamChannelEvents({
          userId: user.id,
          projectId: params.projectId,
          signal: request.signal,
        })) {
          yield sse({
            id: frame.id,
            event: frame.event,
            data: frame.data,
          })
        }
      } finally {
        slot.release()
      }
    },
  )
  .get(
    "/projects/:projectId/chats/:conversationId/messages",
    async ({ params, user }) => {
      const [result, activeRuns] = await Promise.all([
        getChatMessages({
          projectId: params.projectId,
          conversationId: params.conversationId,
        }),
        listActiveRuns(user.id, params.projectId),
      ])
      const activeRun =
        activeRuns.find((r) => r.conversationId === params.conversationId) ??
        null
      const status = activeRun
        ? "running"
        : result.conversation.status === "running"
          ? "done"
          : result.conversation.status

      return {
        conversation: {
          ...result.conversation,
          status,
          activeRunId: activeRun?.runId ?? null,
        },
        messages: result.messages,
        activeRunId: activeRun?.runId ?? null,
      }
    },
  )
  .post(
    "/projects/:projectId/chats/:conversationId/cancel",
    async ({ params, user }) => {
      return cancelChatRun({
        projectId: params.projectId,
        userId: user.id,
        conversationId: params.conversationId,
      })
    },
  )
