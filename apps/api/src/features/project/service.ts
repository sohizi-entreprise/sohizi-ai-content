import * as error from "../error"
import * as projectRepo from "./repo"
import { sse } from "elysia"
import { type ModelMessage } from "ai"
import { z } from "zod"
import { getCommands } from "@/catalog/commands"
import modelsTracker from "@/catalog/models-tracker"
import { buildProjectBriefContent, getPresets } from "@/catalog/presets"
import {
  ESTIMATE_OVERBOOKING_FACTOR,
  InsufficientCreditsError,
  billingService,
  calculateTextCredits,
  withBillingStream,
} from "@/features/billing"
import { estimateInputTokens } from "../ai/agent/utils/estimate-token"
import { createBillableLlmClient } from "../ai/agent/utils/llm-client"
import { streamEvents } from "../ai/agent/utils/llm-response"
import * as chatService from "../chat/service"
import { getResolvedTextModel } from "../models/repo"
import { getRandomFallbackIdea } from "./fallback-ideas"
import { getProjectModelPreferences } from "./model-preferences"
import {
  createInputProjectSchema,
  createProjectSchema,
  createTemplateSchema,
  deleteProjectSchema,
  generateProjectIdeaSchema,
  updateProjectSchema,
} from "./schema"

import { CursorPaginationOptions } from "@/type"
import { RepositoryError } from "../error"
import { getErrorMessage } from "@/utils/get-error-message"
import { generateSlug } from "@/utils/slug"

const INITIAL_KOLI_INPUT_TOKEN_ESTIMATE = 10_000
const INITIAL_KOLI_OUTPUT_TOKEN_ESTIMATE = 1_536

const isInputProject = (
  data: z.infer<typeof createProjectSchema>,
): data is z.infer<typeof createInputProjectSchema> =>
  "presets" in data || "brief" in data

async function resolveDefaultLeadingAgentModel(
  projectId: string,
  requestedModelId?: string | null,
) {
  if (requestedModelId) {
    const resolved = await getResolvedTextModel(requestedModelId)
    if (resolved) {
      return { model: resolved, reasoningEffort: undefined }
    }
  }

  const preferences = await getProjectModelPreferences(projectId)
  const leadingAgentPref = preferences.find(
    (pref) => pref.key === "leading-agent",
  )
  if (!leadingAgentPref) return null

  const resolved = await getResolvedTextModel(leadingAgentPref.modelId)
  if (!resolved) return null

  const reasoningEffort =
    leadingAgentPref.parameters.reasoning_effort != null
      ? String(leadingAgentPref.parameters.reasoning_effort)
      : undefined

  return { model: resolved, reasoningEffort }
}

async function maybeStartInitialKoliRun(params: {
  userId: string
  organizationId: string
  projectId: string
  promptText: string
  requestedModelId?: string | null
  commandId?: string | null
}) {
  try {
    const resolvedSelection = await resolveDefaultLeadingAgentModel(
      params.projectId,
      params.requestedModelId,
    )
    if (!resolvedSelection) return null
    const { model, reasoningEffort } = resolvedSelection

    const estimatedCredits = calculateTextCredits(model, {
      inputTokens: INITIAL_KOLI_INPUT_TOKEN_ESTIMATE,
      outputTokens: INITIAL_KOLI_OUTPUT_TOKEN_ESTIMATE,
    })
    const minRequiredCredits = BigInt(
      Math.ceil(estimatedCredits * ESTIMATE_OVERBOOKING_FACTOR),
    )

    const balance = await billingService.getBalance(params.organizationId)
    if (balance < minRequiredCredits) {
      return null
    }

    return await chatService.chatCompletion(params.userId, params.projectId, {
      conversationId: null,
      modelId: model.id,
      ...(reasoningEffort ? { reasoningEffort } : {}),
      ...(params.commandId ? { commands: [params.commandId] } : {}),
      userPrompt: {
        role: "user",
        content: [{ type: "text", text: params.promptText }],
      },
    })
  } catch (err) {
    console.warn(
      `[project] Skipping initial Koli auto-trigger for project ${params.projectId}:`,
      err,
    )
    return null
  }
}

export const startProject = async (
  data: z.infer<typeof createProjectSchema>,
  organizationId: string,
  userId?: string,
) => {
  let briefContent = ""
  if (isInputProject(data)) {
    const presets = await assertInputProject(data)
    briefContent = buildProjectBriefContent(presets, data.presets, data.brief)
  }
  const project = await projectRepo.createProject(
    data,
    organizationId,
    briefContent,
  )

  const trimmedPrompt = isInputProject(data) ? (data.brief?.trim() ?? "") : ""
  const initialChat =
    userId && trimmedPrompt
      ? await maybeStartInitialKoliRun({
          userId,
          organizationId,
          projectId: project.id,
          promptText: trimmedPrompt,
          requestedModelId: isInputProject(data) ? data.modelId : null,
          commandId: isInputProject(data) ? data.commandId : null,
        })
      : null

  return {
    ...project,
    initialChat,
  }
}

function buildIdeaGeneratorMessages(params: {
  formatLabel?: string
  formatModifier?: string
  presetDirectives: Array<{
    label: string
    optionLabel: string
    promptModifier: string
  }>
}): ModelMessage[] {
  const systemPrompt = [
    "You are an imaginative creative director pitching a fresh, compelling video or film concept.",
    "Write a short, vivid synopsis (2 to 3 sentences, roughly 35 to 70 words) with a strong hook, distinct visual atmosphere, and a clear narrative or structural arc.",
    "Vary your concepts widely across worlds, characters, and subjects so every pitch feels original and cinematic.",
    "Strict output rules:",
    "- Output ONLY the film concept synopsis itself.",
    "- Do NOT include titles, headings, labels (like 'Synopsis:' or 'Concept:'), bullet points, quotation marks, or markdown formatting.",
    "- Do NOT include any intro, outro, or conversational commentary.",
  ].join("\n")

  const lines: string[] = []
  if (params.formatLabel) {
    lines.push(
      `Format: ${params.formatLabel}${params.formatModifier ? ` (${params.formatModifier})` : ""}`,
    )
  } else {
    lines.push("Format: Short film / video story")
  }

  for (const directive of params.presetDirectives) {
    lines.push(
      `${directive.label}: ${directive.optionLabel} (${directive.promptModifier})`,
    )
  }

  lines.push(
    "Generate one original, specific film concept that fits this direction.",
  )

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: lines.join("\n") },
  ]
}

export async function* streamProjectIdea(params: {
  data: z.infer<typeof generateProjectIdeaSchema>
  organizationId: string
  userId: string
  abortSignal: AbortSignal
}) {
  const { data, organizationId, userId, abortSignal } = params
  const presets = await getPresets()

  const formatPreset = presets.find((item) => item.key === "format")
  const selectedFormatValue =
    data.format ??
    data.presets.find((item) => item.id === formatPreset?.id)?.value

  const resolvedFormatOption = formatPreset?.options.find(
    (option) =>
      option.value === selectedFormatValue ||
      option.label.toLowerCase() === selectedFormatValue?.toLowerCase(),
  )
  const fallbackFormat = resolvedFormatOption?.value ?? selectedFormatValue

  const presetDirectives: Array<{
    label: string
    optionLabel: string
    promptModifier: string
  }> = []

  for (const selection of data.presets) {
    const preset = presets.find((item) => item.id === selection.id)
    if (!preset || preset.key === "format") continue
    const option = preset.options.find((item) => item.value === selection.value)
    if (!option) continue
    presetDirectives.push({
      label: preset.label,
      optionLabel: option.label,
      promptModifier: option.promptModifier,
    })
  }

  const model = await getResolvedTextModel(modelsTracker.ideaGenerator)
  if (!model) {
    yield sse({
      event: "error",
      data: { error: "Idea generator model not available" },
    })
    return
  }

  const client = createBillableLlmClient({
    model,
    modelConfig: {
      reasoningEffort: "minimal",
      temperature: 1,
      maxOutputTokens: 220,
    },
  })
  const billedStream = withBillingStream(client, billingService)
  const messages = buildIdeaGeneratorMessages({
    formatLabel: resolvedFormatOption?.label ?? data.format,
    formatModifier: resolvedFormatOption?.promptModifier,
    presetDirectives,
  })
  const streamInput = {
    messages,
    estimatedInputTokens: estimateInputTokens(messages, 1.15),
    estimatedOutputTokens: 160,
    stream: true as const,
    disableTools: true,
    telemetryFunctionId: "generate-project-idea",
  }

  const [estimatedCredits, balance] = await Promise.all([
    client.estimateCost(streamInput),
    billingService.getBalance(organizationId),
  ])

  yield sse({
    event: "ready",
    data: { event: "ready" },
  })

  if (balance < BigInt(estimatedCredits)) {
    yield sse({
      event: "delta",
      data: { text: getRandomFallbackIdea(fallbackFormat) },
    })
    yield sse({
      event: "done",
      data: { event: "done" },
    })
    return
  }

  try {
    let streamError: string | null = null
    for await (const chunk of billedStream(streamInput, {
      organizationId,
      userId,
      signal: abortSignal,
      metadata: {
        runId: crypto.randomUUID(),
        operation: "generate-project-idea",
      },
    })) {
      if (chunk.type === streamEvents.textDelta) {
        yield sse({
          event: "delta",
          data: { text: chunk.text },
        })
      } else if (chunk.type === streamEvents.error) {
        streamError = chunk.error
      } else if (
        chunk.type === streamEvents.complete &&
        chunk.finishReason === "error" &&
        chunk.error
      ) {
        streamError = chunk.error
      }
    }

    if (streamError) {
      yield sse({
        event: "error",
        data: { error: streamError },
      })
      return
    }

    yield sse({
      event: "done",
      data: { event: "done" },
    })
  } catch (err) {
    if (err instanceof InsufficientCreditsError) {
      yield sse({
        event: "delta",
        data: { text: getRandomFallbackIdea(fallbackFormat) },
      })
      yield sse({
        event: "done",
        data: { event: "done" },
      })
      return
    }
    yield sse({
      event: "error",
      data: { error: getErrorMessage(err, "Failed to generate idea") },
    })
  }
}

async function assertInputProject(
  data: z.infer<typeof createInputProjectSchema>,
) {
  const [presets, commands] = await Promise.all([getPresets(), getCommands()])
  const seenPresetIds = new Set<string>()

  for (const selection of data.presets) {
    if (seenPresetIds.has(selection.id)) {
      throw new error.BadRequest(`Duplicate preset "${selection.id}"`)
    }
    seenPresetIds.add(selection.id)

    const preset = presets.find((item) => item.id === selection.id)
    if (!preset) {
      throw new error.BadRequest(`Unknown preset "${selection.id}"`)
    }
    const option = preset.options.find((item) => item.value === selection.value)
    if (!option) {
      throw new error.BadRequest(`Invalid value for preset "${selection.id}"`)
    }
  }

  if (
    data.commandId &&
    !commands.some((command) => command.id === data.commandId)
  ) {
    throw new error.BadRequest("Unknown command")
  }

  return presets
}

export const createTemplate = async (
  data: z.infer<typeof createTemplateSchema>,
  organizationId: string,
) => {
  const { name } = data
  const slug = generateSlug(name)
  if (!slug) {
    throw new error.BadRequest(
      "Invalid name. Please use a name between 3 and 150 characters.",
    )
  }
  const templatePayload = {
    name,
    slug,
  }
  try {
    const template = await projectRepo.createTemplate(
      templatePayload,
      organizationId,
    )
    return template
  } catch (e) {
    if (e instanceof RepositoryError) {
      switch (e.type) {
        case "NotFound":
        case "Conflict":
          throw new error.BadRequest("Template with this name already exists")
        default:
          throw new error.InternalServerError()
      }
    }
    throw new error.InternalServerError()
  }
}

export const getProject = async (id: string) => {
  try {
    return await projectRepo.getProjectWithRootFiles(id)
  } catch (e) {
    if (e instanceof RepositoryError) {
      switch (e.type) {
        case "NotFound":
          throw new error.NotFound(e.message)
        default:
          throw new error.InternalServerError()
      }
    }
    throw new error.InternalServerError()
  }
}

export const deleteProject = async (
  data: z.infer<typeof deleteProjectSchema>,
) => {
  const { id, title } = data
  const project = await validateProject(id)
  if (title !== project.title) {
    throw new error.BadRequest("Title does not match")
  }
  const confirm = await projectRepo.deleteProject(id)
  if (!confirm) {
    throw new error.InternalServerError(
      "Failed to delete project. Try again later.",
    )
  }
  return { confirmed: confirm }
}

export const updateProject = async (
  id: string,
  data: z.infer<typeof updateProjectSchema>,
) => {
  await validateProject(id)
  const updatedProject = await projectRepo.updateProject(id, data)
  return updatedProject
}

export const listProjects = async (
  options: CursorPaginationOptions,
  organizationId: string,
) => {
  const projects = await projectRepo.listProjects(options, organizationId)
  return projects
}

export const listTemplates = async (
  options: CursorPaginationOptions,
  organizationId: string,
) => {
  const templates = await projectRepo.listTemplates(options, organizationId)
  return templates
}

export const listPublishedTemplates = async (
  options: CursorPaginationOptions,
) => {
  const templates = await projectRepo.listPublishedTemplates(options)
  return templates
}

async function validateProject(projectId: string) {
  const project = await projectRepo.getProjectById(projectId)
  if (!project) {
    throw new error.NotFound("Project not found")
  }
  return project
}
