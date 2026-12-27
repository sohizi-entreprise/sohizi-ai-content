import { NotFound } from "@/features/error"
import {
  HF_ASPECT_RATIO_DIMENSIONS,
  hfStyleTokensSchema,
} from "@/hf-videos/libs/composition-spec"
import {
  compileCompositionToHtml,
  validateCompiledHyperframeHtml,
} from "@/hf-videos/libs/compiler"
import type { HfDocumentType } from "../documents/model"
import * as documentsService from "../documents/service"
import * as conversationsService from "../conversations/service"
import * as timelineService from "../timeline/service"
import type {
  CreateHfProjectInput,
  HfBriefAdditionalSettings,
  HfProjectBrief,
  HfProjectBundle,
  HfProjectListItem,
  HfTemplateKeep,
  HfApprovalMode,
} from "./model"
import * as projectsRepo from "./repository"

const FORMAT_DIRECTION: Record<string, string> = {
  Storytime:
    "Tell it as a narrated true story. Follow one person through a clear beginning, turn, and ending.",
  Explainer:
    "Explain one idea. Define terms, use a concrete example, and move from simple to specific.",
  Documentary:
    "Present real events as observed fact. Use evidence, context, and a neutral narrator.",
  "Ad or promo":
    "Sell one thing in seconds. Hook in the first beat, show the benefit, and end on a clear call to action.",
  "Product launch":
    "Show what was built. State the problem, reveal the product, and close with one clear next step.",
}

const AUDIENCE_DIRECTION: Record<string, string> = {
  "General audience":
    "Write for a general audience. Avoid niche jargon and content that shuts out a broad viewer.",
  "History fans":
    "Write for history fans. Favor precise dates, places, and sources, and reward prior knowledge.",
  "Science fans":
    "Write for science fans. Stay accurate, show the mechanism, and do not oversimplify.",
  Customers:
    "Write for customers. Lead with their problem and the concrete benefit, in plain language.",
  "Kids and families":
    "Write for a family watching together. Keep it understandable to children and interesting to adults.",
}

const KEEP_LABELS: Record<HfTemplateKeep, string> = {
  structure: "Structure",
  pace: "Pace",
  look: "Look",
  music: "Music",
}

const KEEP_DIRECTION: Record<HfTemplateKeep, string> = {
  structure: "Keep the template's beat structure and scene order.",
  pace: "Keep the template's pacing and beat lengths.",
  look: "Keep the template's visual look: palette, typography, and grading.",
  music: "Keep the template's music and sound design.",
}

const APPROVAL_LABELS: Record<HfApprovalMode, string> = {
  "every-step": "Approve every step",
  auto: "Let Koli run",
}

export function readHfBriefAdditionalSettings(
  brief: HfProjectBrief,
): HfBriefAdditionalSettings {
  return (brief.additionalSettings ?? {}) as HfBriefAdditionalSettings
}

export function buildHfProjectBriefContent(brief: HfProjectBrief): string {
  const settings = readHfBriefAdditionalSettings(brief)
  const template = settings.template
  const prompt = brief.prompt?.trim() ?? ""

  const properties: Array<{ label: string; value: string }> = []
  if (brief.format) properties.push({ label: "Format", value: brief.format })
  if (brief.targetDurationSeconds != null) {
    properties.push({
      label: "Length",
      value: `${brief.targetDurationSeconds} seconds`,
    })
  }
  if (brief.aspectRatio) {
    properties.push({ label: "Aspect Ratio", value: brief.aspectRatio })
  }
  if (brief.audience) {
    properties.push({ label: "Audience", value: brief.audience })
  }
  if (template) properties.push({ label: "Template", value: template.name })
  if (settings.approvalMode) {
    properties.push({
      label: "Approval",
      value: APPROVAL_LABELS[settings.approvalMode],
    })
  }

  const directions: Array<{ label: string; modifier: string }> = []
  const formatDirection = brief.format && FORMAT_DIRECTION[brief.format]
  if (formatDirection) {
    directions.push({ label: "Format", modifier: formatDirection })
  }
  const audienceDirection = brief.audience && AUDIENCE_DIRECTION[brief.audience]
  if (audienceDirection) {
    directions.push({ label: "Audience", modifier: audienceDirection })
  }
  for (const keep of template?.keep ?? []) {
    directions.push({
      label: `Keep ${KEEP_LABELS[keep]}`,
      modifier: KEEP_DIRECTION[keep],
    })
  }
  const styleNotes = brief.styleNotes?.trim()
  if (styleNotes) directions.push({ label: "Style", modifier: styleNotes })

  if (!prompt && properties.length === 0 && directions.length === 0) {
    return ""
  }

  const sections: string[] = ["# Project Brief"]

  if (properties.length > 0) {
    sections.push(
      [
        ":::properties",
        "title: Production Specifications",
        "layout: grid",
        ...properties.map((item) => `- ${item.label}: ${item.value}`),
        ":::",
      ].join("\n"),
    )
  }

  if (directions.length > 0) {
    sections.push(
      [
        ":::attributes",
        "title: Creative Direction",
        "",
        directions
          .map((item) => `- ${item.label}:\n  ${item.modifier}`)
          .join("\n\n"),
        ":::",
      ].join("\n"),
    )
  }

  if (prompt) sections.push(prompt)

  return `${sections.join("\n\n")}\n`
}

export async function listProjects(
  organizationId: string,
): Promise<HfProjectListItem[]> {
  return projectsRepo.listProjects(organizationId)
}

export async function getProjectById(projectId: string) {
  return projectsRepo.getProjectById(projectId)
}

export async function requireProject(projectId: string) {
  const project = await projectsRepo.getProjectById(projectId)
  if (!project) throw new NotFound(`Project not found: ${projectId}`)
  return project
}

export async function updateProjectRow(
  projectId: string,
  patch: Parameters<typeof projectsRepo.updateProjectRow>[1],
) {
  return projectsRepo.updateProjectRow(projectId, patch)
}

export async function getProjectBundle(
  projectId: string,
  options?: { conversationId?: string | null },
): Promise<HfProjectBundle | null> {
  const [project, composition] = await Promise.all([
    projectsRepo.getProjectById(projectId),
    timelineService.getCompositionByProjectId(projectId),
  ])
  if (!project || !composition) return null

  const [tracks, clips, conversation, documents, brief] = await Promise.all([
    timelineService.listTracks(composition.id),
    timelineService.listClips(composition.id),
    conversationsService.getProjectConversation(
      projectId,
      options?.conversationId,
    ),
    documentsService.listProjectDocuments(projectId),
    documentsService.getProjectDocument(
      projectId,
      "brief" satisfies HfDocumentType,
    ),
  ])

  const messages = conversation
    ? await conversationsService.listMessages(conversation.id)
    : []

  return {
    project,
    composition,
    tracks,
    clips,
    conversation,
    messages,
    brief,
    documents,
  }
}

export async function requireProjectBundle(
  projectId: string,
  options?: { conversationId?: string | null },
): Promise<HfProjectBundle> {
  const bundle = await getProjectBundle(projectId, options)
  if (!bundle) throw new NotFound(`Project not found: ${projectId}`)
  return bundle
}

export async function createProjectService(
  input: CreateHfProjectInput,
  owner: { userId: string; organizationId: string },
): Promise<HfProjectBundle> {
  const templateRow = input.template?.id
    ? await projectsRepo.getTemplateById(input.template.id)
    : null

  const additionalSettings: HfBriefAdditionalSettings = {
    ...(input.template
      ? {
          template: {
            ...(templateRow ? { id: templateRow.id } : {}),
            name: templateRow?.name ?? input.template.name,
            keep: input.template.keep,
          },
        }
      : {}),
    ...(input.approvalMode ? { approvalMode: input.approvalMode } : {}),
  }

  const brief: HfProjectBrief = {
    ...(input.prompt ? { prompt: input.prompt } : {}),
    ...(input.format ? { format: input.format } : {}),
    ...(input.audience ? { audience: input.audience } : {}),
    ...(input.styleNotes ? { styleNotes: input.styleNotes } : {}),
    aspectRatio: input.aspectRatio,
    targetDurationSeconds: input.durationSeconds,
    ...(Object.keys(additionalSettings).length > 0
      ? { additionalSettings }
      : {}),
  }
  const briefContent = buildHfProjectBriefContent(brief)

  const dims = HF_ASPECT_RATIO_DIMENSIONS[input.aspectRatio]
  const styleTokens = hfStyleTokensSchema.parse({
    backgroundColor: input.backgroundColor,
  })
  const cameraRig = {
    enabled: true,
    waypoints: [],
  }

  const initialHtml = compileCompositionToHtml({
    projectId: "init",
    title: input.title,
    width: dims.width,
    height: dims.height,
    fps: input.fps,
    durationSeconds: input.durationSeconds,
    backgroundColor: input.backgroundColor,
    motionBlur: false,
    styleTokens,
    cameraRig,
    transitions: [],
    variables: [],
    variableValues: {},
    fonts: [],
    clips: [],
  })

  const lintSummary = await validateCompiledHyperframeHtml(initialHtml)

  return projectsRepo.createProjectWithComposition({
    project: {
      title: input.title,
      status: "ready",
      brief,
      fromTemplateId: templateRow?.id ?? null,
      userId: owner.userId,
      organizationId: owner.organizationId,
    },
    composition: {
      aspectRatio: input.aspectRatio,
      width: dims.width,
      height: dims.height,
      fps: input.fps,
      durationSeconds: input.durationSeconds,
      backgroundColor: input.backgroundColor,
      styleTokens,
      cameraRig,
      compiledHtml: initialHtml,
      lintSummary,
    },
    briefDocument: briefContent ? { content: briefContent } : null,
  })
}
