import { Elysia } from "elysia"
import * as errors from "@/features/error"
import {
  runHfVideoChatTurn,
  streamHfVideoChatTurn,
} from "@/agent/harness/hf-videos"
import {
  chatHfProjectInputSchema,
  createHfProjectInputSchema,
  updateHfProjectInputSchema,
  upsertHfClipsBatchSchema,
} from "../schemas"
import {
  createProjectService,
  deleteClipsService,
  getProjectBundle,
  listProjects,
  recompileAndValidateProject,
  updateProjectSettingsService,
  upsertClipsService,
} from "../service"

export const hfVideosRoutes = new Elysia({ prefix: "/hf-videos" })
  .get("/projects", async () => {
    const projects = await listProjects()
    return { projects }
  })
  .post("/projects", async ({ body }) => {
    const parsed = createHfProjectInputSchema.safeParse(body)
    if (!parsed.success) {
      throw new errors.BadRequest(parsed.error.message)
    }

    const bundle = await createProjectService(parsed.data)
    return bundle
  })
  .get("/projects/:projectId", async ({ params }) => {
    const bundle = await getProjectBundle(params.projectId)
    if (!bundle) {
      throw new errors.NotFound("HF Video project not found")
    }
    return bundle
  })
  .patch("/projects/:projectId", async ({ params, body }) => {
    const parsed = updateHfProjectInputSchema.safeParse(body)
    if (!parsed.success) {
      throw new errors.BadRequest(parsed.error.message)
    }

    const existing = await getProjectBundle(params.projectId)
    if (!existing) {
      throw new errors.NotFound("HF Video project not found")
    }

    const { bundle } = await updateProjectSettingsService(
      params.projectId,
      parsed.data,
    )
    return bundle
  })
  .post("/projects/:projectId/clips", async ({ params, body }) => {
    const parsed = upsertHfClipsBatchSchema.safeParse(body)
    if (!parsed.success) {
      throw new errors.BadRequest(parsed.error.message)
    }

    const existing = await getProjectBundle(params.projectId)
    if (!existing) {
      throw new errors.NotFound("HF Video project not found")
    }

    const { bundle } = await upsertClipsService(
      params.projectId,
      parsed.data.clips,
    )
    return bundle
  })
  .delete("/projects/:projectId/clips/:clipKey", async ({ params }) => {
    const existing = await getProjectBundle(params.projectId)
    if (!existing) {
      throw new errors.NotFound("HF Video project not found")
    }

    const { bundle } = await deleteClipsService(params.projectId, [
      params.clipKey,
    ])
    return bundle
  })
  .post("/projects/:projectId/compile", async ({ params }) => {
    const existing = await getProjectBundle(params.projectId)
    if (!existing) {
      throw new errors.NotFound("HF Video project not found")
    }

    const { bundle } = await recompileAndValidateProject(params.projectId, {
      saveRevision: true,
      revisionLabel: "Manual recompile",
    })
    return bundle
  })
  .post("/projects/:projectId/chat", async ({ params, body }) => {
    const parsed = chatHfProjectInputSchema.safeParse(body)
    if (!parsed.success) {
      throw new errors.BadRequest(parsed.error.message)
    }

    const existing = await getProjectBundle(params.projectId)
    if (!existing) {
      throw new errors.NotFound("HF Video project not found")
    }

    const result = await runHfVideoChatTurn({
      projectId: params.projectId,
      userPrompt: parsed.data.message,
      modelId: parsed.data.modelId,
    })

    return {
      assistantMessage: result.assistantMessage,
      ...result.bundle,
    }
  })
  .post("/projects/:projectId/chat/stream", async ({ params, body }) => {
    const parsed = chatHfProjectInputSchema.safeParse(body)
    if (!parsed.success) {
      throw new errors.BadRequest(parsed.error.message)
    }

    const existing = await getProjectBundle(params.projectId)
    if (!existing) {
      throw new errors.NotFound("HF Video project not found")
    }

    const stream = streamHfVideoChatTurn({
      projectId: params.projectId,
      userPrompt: parsed.data.message,
      modelId: parsed.data.modelId,
    })

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    })
  })
