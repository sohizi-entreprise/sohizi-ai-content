import {
  assetManagerContextTemplate,
  assetManagerPrompt,
  assetManagerRolePrompt,
} from "./agents/asset-manager"
import {
  directorContextTemplate,
  directorPrompt,
  directorRolePrompt,
} from "./agents/director"
import {
  motionDesignerContextTemplate,
  motionDesignerPrompt,
  motionDesignerRolePrompt,
} from "./agents/motion-designer"
import {
  plannerContextTemplate,
  plannerPrompt,
  plannerRolePrompt,
} from "./agents/planner"
import {
  researcherContextTemplate,
  researcherPrompt,
  researcherRolePrompt,
} from "./agents/researcher"
import {
  reviewerContextTemplate,
  reviewerPrompt,
  reviewerRolePrompt,
} from "./agents/reviewer"
import {
  scriptWriterContextTemplate,
  scriptWriterPrompt,
  scriptWriterRolePrompt,
} from "./agents/script-writer"
import {
  storyboarderContextTemplate,
  storyboarderPrompt,
  storyboarderRolePrompt,
} from "./agents/storyboarder"
import {
  videoEditorContextTemplate,
  videoEditorPrompt,
  videoEditorRolePrompt,
} from "./agents/video-editor"
import { untrustedContentPrompt } from "./fragments/untrusted-content"
import { workerReceiptPrompt } from "./fragments/worker-receipt"
import { projectBriefSectionPrompt } from "./project-brief-section"
import { recentConversationPrompt } from "./recent-conversation"
import { systemPrompt } from "./system"

export {
  assetManagerContextTemplate,
  assetManagerPrompt,
  assetManagerRolePrompt,
} from "./agents/asset-manager"
export {
  directorContextTemplate,
  directorPrompt,
  directorRolePrompt,
} from "./agents/director"
export {
  motionDesignerContextTemplate,
  motionDesignerPrompt,
  motionDesignerRolePrompt,
} from "./agents/motion-designer"
export {
  plannerContextTemplate,
  plannerPrompt,
  plannerRolePrompt,
} from "./agents/planner"
export {
  researcherContextTemplate,
  researcherPrompt,
  researcherRolePrompt,
} from "./agents/researcher"
export {
  reviewerContextTemplate,
  reviewerPrompt,
  reviewerRolePrompt,
} from "./agents/reviewer"
export {
  scriptWriterContextTemplate,
  scriptWriterPrompt,
  scriptWriterRolePrompt,
} from "./agents/script-writer"
export {
  storyboarderContextTemplate,
  storyboarderPrompt,
  storyboarderRolePrompt,
} from "./agents/storyboarder"
export {
  videoEditorContextTemplate,
  videoEditorPrompt,
  videoEditorRolePrompt,
} from "./agents/video-editor"
export { untrustedContentPrompt } from "./fragments/untrusted-content"
export { workerReceiptPrompt } from "./fragments/worker-receipt"
export { projectBriefSectionPrompt } from "./project-brief-section"
export { recentConversationPrompt } from "./recent-conversation"
export { systemPrompt } from "./system"

export const HF_VIDEO_AGENT_NAMES = [
  "director",
  "researcher",
  "script-writer",
  "planner",
  "storyboarder",
  "asset-manager",
  "motion-designer",
  "video-editor",
  "reviewer",
] as const

export type HfVideoAgentName = (typeof HF_VIDEO_AGENT_NAMES)[number]

export const HF_VIDEO_AGENT_PROMPTS = {
  director: directorPrompt,
  researcher: researcherPrompt,
  "script-writer": scriptWriterPrompt,
  planner: plannerPrompt,
  storyboarder: storyboarderPrompt,
  "asset-manager": assetManagerPrompt,
  "motion-designer": motionDesignerPrompt,
  "video-editor": videoEditorPrompt,
  reviewer: reviewerPrompt,
} as const satisfies Record<HfVideoAgentName, string>

export const HF_VIDEO_AGENT_ROLE_PROMPTS = {
  director: directorRolePrompt,
  researcher: researcherRolePrompt,
  "script-writer": scriptWriterRolePrompt,
  planner: plannerRolePrompt,
  storyboarder: storyboarderRolePrompt,
  "asset-manager": assetManagerRolePrompt,
  "motion-designer": motionDesignerRolePrompt,
  "video-editor": videoEditorRolePrompt,
  reviewer: reviewerRolePrompt,
} as const satisfies Record<HfVideoAgentName, string>

export const HF_VIDEO_AGENT_CONTEXT_TEMPLATES = {
  director: directorContextTemplate,
  researcher: researcherContextTemplate,
  "script-writer": scriptWriterContextTemplate,
  planner: plannerContextTemplate,
  storyboarder: storyboarderContextTemplate,
  "asset-manager": assetManagerContextTemplate,
  "motion-designer": motionDesignerContextTemplate,
  "video-editor": videoEditorContextTemplate,
  reviewer: reviewerContextTemplate,
} as const satisfies Record<HfVideoAgentName, string>

export const HF_VIDEO_PROMPTS = {
  system: systemPrompt,
  "project-brief-section": projectBriefSectionPrompt,
  "recent-conversation": recentConversationPrompt,
  "fragments/untrusted-content": untrustedContentPrompt,
  "fragments/worker-receipt": workerReceiptPrompt,
  "agents/director": directorPrompt,
  "agents/researcher": researcherPrompt,
  "agents/script-writer": scriptWriterPrompt,
  "agents/planner": plannerPrompt,
  "agents/storyboarder": storyboarderPrompt,
  "agents/asset-manager": assetManagerPrompt,
  "agents/motion-designer": motionDesignerPrompt,
  "agents/video-editor": videoEditorPrompt,
  "agents/reviewer": reviewerPrompt,
} as const

export type HfVideoPromptName = keyof typeof HF_VIDEO_PROMPTS

export const HF_VIDEO_AGENT_PLACEHOLDERS = {
  director: ["BRIEF", "PROJECT_DIGEST", "OPEN_TASKS"],
  researcher: ["BRIEF", "RESEARCH_QUESTIONS"],
  "script-writer": ["BRIEF", "RESEARCH_CLAIMS", "SCRIPT"],
  planner: ["BRIEF", "SCRIPT", "ASSET_DIGEST", "REFERENCES", "PLAN"],
  storyboarder: [
    "BRIEF_DIGEST",
    "ASSIGNED_SCENES",
    "BEATS",
    "REFERENCES",
    "NEIGHBOURING_SCENES",
  ],
  "asset-manager": [
    "ASSET_REQUIREMENTS",
    "MATCHING_SHOTS_OR_BEATS",
    "EXISTING_ASSETS",
    "REFERENCES",
  ],
  "motion-designer": [
    "ASSIGNED_SHOTS",
    "SCENE_DURATIONS",
    "BRAND_REFERENCES",
    "COMPOSITION_DIGEST",
  ],
  "video-editor": [
    "PLAN_SCENES",
    "SHOTS",
    "BEATS_WITH_TIMINGS",
    "ASSET_DIGEST",
    "TIMELINE_SEGMENT",
  ],
  reviewer: ["BRIEF", "PLAN_DIGEST", "TIMELINE_DIGEST", "LINT_RESULTS"],
} as const satisfies Record<HfVideoAgentName, readonly string[]>

export type HfVideoAgentPlaceholder<Agent extends HfVideoAgentName> =
  (typeof HF_VIDEO_AGENT_PLACEHOLDERS)[Agent][number]

export type HfVideoAgentPromptValues<Agent extends HfVideoAgentName> = Record<
  HfVideoAgentPlaceholder<Agent>,
  string
>

export function loadPrompt(name: string): string {
  if (!(name in HF_VIDEO_PROMPTS)) {
    throw new Error(`Unknown prompt ${name}`)
  }
  return HF_VIDEO_PROMPTS[name as HfVideoPromptName]
}

export function fillPrompt(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{\{([A-Z0-9_]+)\}\}/g, (token, key: string) => {
    if (!(key in values)) {
      throw new Error(`Missing prompt placeholder ${token}`)
    }
    return values[key] ?? ""
  })
}

export function renderPrompt(
  name: string,
  values: Record<string, string>,
): string {
  return fillPrompt(loadPrompt(name), values)
}

export function loadStableAgentRolePrompt(agent: HfVideoAgentName): string {
  const parts = [untrustedContentPrompt]
  if (agent !== "director") {
    parts.push(workerReceiptPrompt)
  }
  parts.push(HF_VIDEO_AGENT_ROLE_PROMPTS[agent])
  return parts.join("\n\n")
}

export function renderAgentContextPrompt<Agent extends HfVideoAgentName>(
  agent: Agent,
  values: HfVideoAgentPromptValues<Agent>,
): string {
  return fillPrompt(HF_VIDEO_AGENT_CONTEXT_TEMPLATES[agent], values)
}

export function loadAgentPromptTemplate(agent: HfVideoAgentName): string {
  const parts = [untrustedContentPrompt]
  if (agent !== "director") {
    parts.push(workerReceiptPrompt)
  }
  parts.push(HF_VIDEO_AGENT_PROMPTS[agent])
  return parts.join("\n\n")
}

export function renderAgentPrompt<Agent extends HfVideoAgentName>(
  agent: Agent,
  values: HfVideoAgentPromptValues<Agent>,
): string {
  return fillPrompt(loadAgentPromptTemplate(agent), values)
}
