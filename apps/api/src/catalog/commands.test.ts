import { describe, expect, it } from "bun:test"
import { SYSTEM_LEVEL_FILES } from "@/agent/harness/film-studio/constants/system-files"
import {
  getCommands,
  loadCommands,
  resetCommandCache,
  resolveCatalogCommands,
  toPublicCommands,
} from "./commands"

describe("commands", () => {
  it("caches the project commands", async () => {
    resetCommandCache()
    const first = await getCommands(loadCommands)
    const second = await getCommands(loadCommands)

    expect(first.map((command) => command.id)).toEqual([
      "plan",
      "script",
      "storyboard",
      "brainstorm",
    ])
    expect(second).toBe(first)
  })

  it("hides prompt modifiers from the public payload", async () => {
    const [plan] = toPublicCommands(await getCommands(loadCommands))

    expect(plan).toEqual({
      id: "plan",
      name: "Plan",
    })
    expect(plan).not.toHaveProperty("promptModifier")
  })

  it("resolves catalog commands by id or name without duplicates", async () => {
    const commands = await getCommands(loadCommands)
    const resolved = resolveCatalogCommands(commands, [
      "plan",
      "Storyboard",
      "plan",
      "unknown",
    ])

    expect(resolved.map((command) => command.id)).toEqual([
      "plan",
      "storyboard",
    ])
  })

  it("instructs document-producing commands to use /system/syntax/document", async () => {
    resetCommandCache()
    const commands = await getCommands(loadCommands)
    const plan = commands.find((command) => command.id === "plan")
    const script = commands.find((command) => command.id === "script")
    const storyboard = commands.find((command) => command.id === "storyboard")
    const brainstorm = commands.find((command) => command.id === "brainstorm")

    expect(plan?.promptModifier).toContain("/system/skills/generate-plan")
    expect(
      SYSTEM_LEVEL_FILES["/system/skills/generate-plan"].content,
    ).toContain("/system/syntax/document")
    expect(script?.promptModifier).toContain("/system/syntax/document")
    expect(storyboard?.promptModifier).toContain("/system/skills/storyboard")
    expect(SYSTEM_LEVEL_FILES["/system/skills/storyboard"].content).toContain(
      "/system/syntax/storyboard",
    )
    expect(SYSTEM_LEVEL_FILES["/system/skills/storyboard"].content).toContain(
      "/system/skills/image-video-generation",
    )
    expect(brainstorm?.promptModifier).toContain("/system/syntax/document")
  })
})
