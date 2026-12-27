import type { HfVideoAgentName } from "../prompts"
import { chatMarkdownSkill } from "./chat-markdown"
import { cinematographyAndCameraSkill } from "./cinematography-and-camera"
import { documentBriefSkill } from "./document-brief"
import { documentPlanSkill } from "./document-plan"
import { documentResearchSkill } from "./document-research"
import { documentReviewSkill } from "./document-review"
import { documentScriptSkill } from "./document-script"
import { documentStoryboardSkill } from "./document-storyboard"
import { hyperframesBestPracticesSkill } from "./hyperframes-best-practices"
import { koliMarkdownSkill } from "./koli-markdown"
import { motionGraphicsAndMediaSkill } from "./motion-graphics-and-media"
import { threejsAndWebglSkill } from "./threejs-and-webgl"

export { chatMarkdownSkill } from "./chat-markdown"
export { cinematographyAndCameraSkill } from "./cinematography-and-camera"
export { documentBriefSkill } from "./document-brief"
export { documentPlanSkill } from "./document-plan"
export { documentResearchSkill } from "./document-research"
export { documentReviewSkill } from "./document-review"
export { documentScriptSkill } from "./document-script"
export { documentStoryboardSkill } from "./document-storyboard"
export { hyperframesBestPracticesSkill } from "./hyperframes-best-practices"
export { koliMarkdownSkill } from "./koli-markdown"
export { motionGraphicsAndMediaSkill } from "./motion-graphics-and-media"
export { threejsAndWebglSkill } from "./threejs-and-webgl"

export const HF_VIDEO_SKILL_NAMES = [
  "hyperframes-best-practices",
  "cinematography-and-camera",
  "threejs-and-webgl",
  "motion-graphics-and-media",
] as const

export const HF_VIDEO_MARKDOWN_SKILL_NAMES = [
  "koli-markdown",
  "chat-markdown",
  "document-brief",
  "document-research",
  "document-script",
  "document-plan",
  "document-storyboard",
  "document-review",
] as const

export type HfVideoSkillName = (typeof HF_VIDEO_SKILL_NAMES)[number]
export type HfVideoMarkdownSkillName =
  (typeof HF_VIDEO_MARKDOWN_SKILL_NAMES)[number]
export type HfVideoCatalogSkillName =
  HfVideoSkillName | HfVideoMarkdownSkillName

export const HF_VIDEO_SKILLS = {
  "hyperframes-best-practices": hyperframesBestPracticesSkill,
  "cinematography-and-camera": cinematographyAndCameraSkill,
  "threejs-and-webgl": threejsAndWebglSkill,
  "motion-graphics-and-media": motionGraphicsAndMediaSkill,
  "koli-markdown": koliMarkdownSkill,
  "chat-markdown": chatMarkdownSkill,
  "document-brief": documentBriefSkill,
  "document-research": documentResearchSkill,
  "document-script": documentScriptSkill,
  "document-plan": documentPlanSkill,
  "document-storyboard": documentStoryboardSkill,
  "document-review": documentReviewSkill,
} as const satisfies Record<HfVideoCatalogSkillName, string>

export const HF_VIDEO_AGENT_MARKDOWN_SKILLS = {
  director: ["koli-markdown", "chat-markdown", "document-brief"],
  researcher: ["koli-markdown", "document-research"],
  "script-writer": ["koli-markdown", "document-script"],
  planner: ["koli-markdown", "document-plan"],
  storyboarder: ["koli-markdown", "document-storyboard"],
  "asset-manager": ["koli-markdown"],
  "motion-designer": ["koli-markdown"],
  "video-editor": ["koli-markdown"],
  reviewer: ["koli-markdown", "document-review"],
} as const satisfies Record<
  HfVideoAgentName,
  readonly HfVideoMarkdownSkillName[]
>

export function loadHfVideoSkill(name: HfVideoCatalogSkillName): string {
  return HF_VIDEO_SKILLS[name]
}

export function loadAllHfVideoSkillsSummary(): string {
  return HF_VIDEO_SKILL_NAMES.map((name) => loadHfVideoSkill(name)).join(
    "\n\n---\n\n",
  )
}

export function loadAgentMarkdownSkills(agent: HfVideoAgentName): string {
  return HF_VIDEO_AGENT_MARKDOWN_SKILLS[agent]
    .map((name) => loadHfVideoSkill(name))
    .join("\n\n---\n\n")
}
