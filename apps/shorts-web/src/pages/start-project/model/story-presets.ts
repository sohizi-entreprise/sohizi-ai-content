import type { StoryFormat } from "@/entities/project"
import type {
  HfApprovalMode,
  HfAspectRatio,
  HfTemplateKeep,
} from "@/shared/api"

export type StoryBeatTone = "video" | "still" | "stock" | "motion"

export interface StoryBeat {
  label: string
  seconds: number
  tone: StoryBeatTone
}

export interface StoryTemplate {
  id: string
  title: string
  subtitle: string
  format: StoryFormat
  durationSeconds: number
  imageUrl: string
  videoUrl?: string
  idea: string
  goodFor: string
  beats: ReadonlyArray<StoryBeat>
}

export const STORY_TEMPLATES: ReadonlyArray<StoryTemplate> = [
  {
    id: "one-fact",
    title: "One fact, big ending",
    subtitle: "Documentary",
    format: "Documentary",
    durationSeconds: 90,
    imageUrl: "/templates/template-1.jpg",
    idea: "One surprising fact about space, told like a documentary with a big reveal at the end.",
    goodFor: "Good for history and science.",
    beats: [
      { label: "Hook", seconds: 8, tone: "video" },
      { label: "Setup", seconds: 12, tone: "still" },
      { label: "Turn", seconds: 14, tone: "stock" },
      { label: "Detail", seconds: 20, tone: "still" },
      { label: "Ending", seconds: 22, tone: "video" },
      { label: "Close", seconds: 14, tone: "motion" },
    ],
  },
  {
    id: "into-the-unknown",
    title: "Into the unknown",
    subtitle: "Explainer",
    format: "Explainer",
    durationSeconds: 80,
    imageUrl: "/templates/template-2.jpg",
    idea: "Explain what lives in the deep ocean, from the surface down into the dark.",
    goodFor: "Good for science and how things work.",
    beats: [
      { label: "Hook", seconds: 6, tone: "video" },
      { label: "Question", seconds: 10, tone: "still" },
      { label: "Surface", seconds: 12, tone: "stock" },
      { label: "Descent", seconds: 14, tone: "still" },
      { label: "Depths", seconds: 16, tone: "stock" },
      { label: "Answer", seconds: 12, tone: "video" },
      { label: "Close", seconds: 10, tone: "motion" },
    ],
  },
  {
    id: "launch-day",
    title: "Launch day",
    subtitle: "Product launch",
    format: "Product launch",
    durationSeconds: 45,
    imageUrl: "/templates/template-3.jpg",
    idea: "Launch a new app: show the problem, the product and one clear call to action.",
    goodFor: "Good for apps and new products.",
    beats: [
      { label: "Hook", seconds: 5, tone: "video" },
      { label: "Problem", seconds: 8, tone: "still" },
      { label: "Product", seconds: 14, tone: "stock" },
      { label: "Proof", seconds: 10, tone: "still" },
      { label: "Call", seconds: 8, tone: "motion" },
    ],
  },
  {
    id: "crave-it",
    title: "Crave it",
    subtitle: "Ad",
    format: "Ad or promo",
    durationSeconds: 20,
    imageUrl: "/templates/template-4.jpg",
    idea: "A fast, punchy ad for an ice-cold drink. Make people crave it.",
    goodFor: "Good for food, drinks and quick ads.",
    beats: [
      { label: "Hook", seconds: 3, tone: "video" },
      { label: "Product", seconds: 6, tone: "stock" },
      { label: "Craving", seconds: 7, tone: "still" },
      { label: "Tagline", seconds: 4, tone: "motion" },
    ],
  },
  {
    id: "first-person",
    title: "Told in first person",
    subtitle: "Storytime",
    format: "Storytime",
    durationSeconds: 60,
    imageUrl: "/templates/template-5.jpg",
    idea: "A first-person story about a late-night train ride through a rainy city.",
    goodFor: "Good for personal and true stories.",
    beats: [
      { label: "Hook", seconds: 6, tone: "video" },
      { label: "Setting", seconds: 10, tone: "still" },
      { label: "Rising", seconds: 12, tone: "stock" },
      { label: "Moment", seconds: 14, tone: "video" },
      { label: "Reflect", seconds: 10, tone: "still" },
      { label: "Close", seconds: 8, tone: "motion" },
    ],
  },
  {
    id: "how-it-spread",
    title: "How it spread",
    subtitle: "Map explainer",
    format: "Explainer",
    durationSeconds: 55,
    imageUrl: "/templates/template-6.jpg",
    idea: "Show on a map how a fire spread through a city, street by street.",
    goodFor: "Good for maps, history and events.",
    beats: [
      { label: "Hook", seconds: 6, tone: "video" },
      { label: "Origin", seconds: 10, tone: "still" },
      { label: "Spread", seconds: 18, tone: "stock" },
      { label: "Peak", seconds: 12, tone: "video" },
      { label: "After", seconds: 9, tone: "motion" },
    ],
  },
]

export const TEMPLATE_KEEP_OPTIONS: ReadonlyArray<{
  value: HfTemplateKeep
  label: string
}> = [
  { value: "structure", label: "Structure" },
  { value: "pace", label: "Pace" },
  { value: "look", label: "Look" },
  { value: "music", label: "Music" },
]

export const DEFAULT_TEMPLATE_KEEP: ReadonlyArray<HfTemplateKeep> = [
  "structure",
  "pace",
  "music",
]

export const APPROVAL_MODES: ReadonlyArray<{
  value: HfApprovalMode
  label: string
  helper: string
}> = [
  {
    value: "every-step",
    label: "Approve every step",
    helper: "Koli checks with you before moving on",
  },
  {
    value: "auto",
    label: "Let Koli run",
    helper: "Koli makes the whole video, you review it at the end",
  },
]

export const ASPECT_RATIOS: ReadonlyArray<{
  value: HfAspectRatio
  helper: string
}> = [
  { value: "9:16", helper: "Shorts, Reels, TikTok" },
  { value: "16:9", helper: "YouTube and the web" },
  { value: "1:1", helper: "Square feed" },
  { value: "4:5", helper: "Instagram feed" },
]

export const DURATIONS = [15, 30, 45, 60, 90] as const

export const AUDIENCES = [
  "General audience",
  "History fans",
  "Science fans",
  "Customers",
  "Kids and families",
] as const

export type Audience = (typeof AUDIENCES)[number]

const MAX_TITLE_LENGTH = 60

export function titleFromIdea(idea: string) {
  const firstSentence = idea.trim().split(/(?<=[.!?])\s/)[0] ?? idea
  if (firstSentence.length <= MAX_TITLE_LENGTH) return firstSentence
  const cut = firstSentence.slice(0, MAX_TITLE_LENGTH)
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : cut.length)}…`
}

export function saveInitialPrompt(input: {
  projectId: string
  storyIdea: string
  format: StoryFormat
  audience: Audience
  durationSeconds: number
  aspectRatio: HfAspectRatio
  templateTitle?: string
}) {
  const template = input.templateTitle
    ? ` Template: ${input.templateTitle}.`
    : ""
  window.sessionStorage.setItem(
    `hf-initial-prompt:${input.projectId}`,
    `${input.storyIdea}\n\nFormat: ${input.format}. Audience: ${input.audience}. Length: ${input.durationSeconds} seconds at ${input.aspectRatio}.${template}`,
  )
}
