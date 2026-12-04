import { describe, expect, it } from "bun:test"
import {
  parseSkillDocument,
  serializeSkillDocument,
} from "@/features/file-system/skill-document"
import {
  getCatalogSkills,
  getDefaultCatalogSkills,
  loadSkills,
  resetSkillCache,
} from "./skills"
import { collectCatalogErrors } from "./validate"

const FORBIDDEN_CUSTOM_COMPONENTS = [
  ":::card",
  ":::palette",
  ":::timeline",
  ":::moodboard",
  ":::properties",
  ":::attributes",
  ":::sources",
  ":::media",
  ":::tree",
  ":::scene",
  ":::shot",
  ":badge[",
]

const FORBIDDEN_INTERNAL_TOOLS = [
  "fileSystemAPI",
  "mediaOperationsAPI",
  "videoEditorAPI",
  "webAPI",
  "apiDocRead",
  "recallMemory",
  "saveMemory",
  "manageTasks",
  "assignTask",
  "askQuestions",
  "provideStatusUpdate",
]

describe("catalog skills", () => {
  it("loads and caches all 12 catalog skills and passes catalog validation", async () => {
    resetSkillCache()
    const first = await getCatalogSkills(loadSkills)
    const second = await getCatalogSkills(loadSkills)

    expect(first).toHaveLength(12)
    expect(second).toBe(first)
    expect(await collectCatalogErrors()).toEqual([])
  })

  it("marks the 3 core workflow skills as default project skills", async () => {
    resetSkillCache()
    const defaults = await getDefaultCatalogSkills(loadSkills)

    expect(defaults.map((skill) => skill.name)).toEqual([
      "scriptwriting-and-pacing",
      "character-and-world-bible",
      "voiceover-dialogue-and-lipsync",
    ])
  })

  it("round-trips every catalog skill through serializeSkillDocument and parseSkillDocument", async () => {
    const skills = await loadSkills()

    for (const skill of skills) {
      const serialized = serializeSkillDocument({
        description: skill.description,
        instructions: skill.instructions,
      })
      const parsed = parseSkillDocument(serialized)
      expect(parsed).toEqual({
        description: skill.description,
        instructions: skill.instructions,
      })
    }
  })

  it("does not reference custom UI components or internal tool names", async () => {
    const skills = await loadSkills()

    for (const skill of skills) {
      const combined = `${skill.description}\n${skill.instructions}`
      for (const component of FORBIDDEN_CUSTOM_COMPONENTS) {
        expect(combined).not.toContain(component)
      }
      for (const tool of FORBIDDEN_INTERNAL_TOOLS) {
        expect(combined).not.toContain(tool)
      }
    }
  })
})
