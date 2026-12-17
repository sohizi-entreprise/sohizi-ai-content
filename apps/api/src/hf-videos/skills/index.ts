import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const skillsDir = dirname(fileURLToPath(import.meta.url))

export const HF_VIDEO_SKILL_NAMES = [
  "hyperframes-best-practices",
  "cinematography-and-camera",
  "threejs-and-webgl",
  "motion-graphics-and-media",
] as const

export type HfVideoSkillName = (typeof HF_VIDEO_SKILL_NAMES)[number]

const skillCache = new Map<HfVideoSkillName, string>()

export function loadHfVideoSkill(name: HfVideoSkillName): string {
  const cached = skillCache.get(name)
  if (cached) return cached
  const content = readFileSync(join(skillsDir, `${name}.md`), "utf-8")
  skillCache.set(name, content)
  return content
}

export function loadAllHfVideoSkillsSummary(): string {
  return HF_VIDEO_SKILL_NAMES.map((name) => loadHfVideoSkill(name)).join(
    "\n\n---\n\n",
  )
}
