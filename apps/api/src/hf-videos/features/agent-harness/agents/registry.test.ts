import { afterEach, describe, expect, it } from "bun:test"
import { buildStableAgentSystemPrompt } from "./context"
import { resolveAgentModelId } from "./create-agent"
import {
  canAgentWriteDocument,
  getHfAgentDefinition,
  HF_MODELS,
  isAgentDocumentAppendOnly,
  listHfAgentDefinitions,
  resetHfAgentRegistry,
  tuneHfAgent,
} from "./registry"

describe("HF Videos Agent Registry & Model Tiers", () => {
  afterEach(() => {
    resetHfAgentRegistry()
  })

  it("defines all nine roles with expected write ownership and no waitRequest tool", () => {
    const all = listHfAgentDefinitions()
    expect(all.map((d) => d.name)).toEqual([
      "director",
      "researcher",
      "script-writer",
      "planner",
      "storyboarder",
      "asset-manager",
      "motion-designer",
      "video-editor",
      "reviewer",
    ])

    for (const def of all) {
      expect(def.tools).not.toContain("waitRequest")
      if (def.name === "director") {
        expect(def.tools).toContain("delegateTasks")
        expect(def.tools).toContain("manageTask")
        expect(def.tools).not.toContain("submitReceipt")
      } else {
        expect(def.tools).not.toContain("delegateTasks")
        expect(def.tools).toContain("submitReceipt")
      }
    }

    expect(canAgentWriteDocument("director", "brief")).toBe(true)
    expect(canAgentWriteDocument("director", "plan")).toBe(false)
    expect(canAgentWriteDocument("planner", "plan")).toBe(true)
    expect(canAgentWriteDocument("planner", "script")).toBe(false)
    expect(canAgentWriteDocument("researcher", "research")).toBe(true)
    expect(isAgentDocumentAppendOnly("researcher")).toBe(true)
    expect(isAgentDocumentAppendOnly("planner")).toBe(false)
    expect(canAgentWriteDocument("reviewer", "review")).toBe(true)
  })

  it("supports runtime tuning and applies chat model override only to director", () => {
    tuneHfAgent("motion-designer", {
      reasoning: "high",
      maxParallel: 2,
    })
    const md = getHfAgentDefinition("motion-designer")
    expect(md.reasoning).toBe("high")
    expect(md.maxParallel).toBe(2)

    const director = getHfAgentDefinition("director")

    expect(
      resolveAgentModelId({
        agent: "director",
        configuredModel: director.model,
        directorModelOverride: "anthropic/claude-sonnet-4.5",
      }),
    ).toBe("anthropic/claude-sonnet-4.5")

    expect(
      resolveAgentModelId({
        agent: "motion-designer",
        configuredModel: md.model,
        directorModelOverride: "anthropic/claude-sonnet-4.5",
      }),
    ).toBe(HF_MODELS.default)

    expect(
      resolveAgentModelId({
        agent: "motion-designer",
        configuredModel: tuneHfAgent("motion-designer", {
          model: "openai/gpt-5",
        }).model,
      }),
    ).toBe("openai/gpt-5")
  })

  it("produces identical byte-for-byte stable system prompts per role for cache sharing", () => {
    const p1 = buildStableAgentSystemPrompt("motion-designer")
    const p2 = buildStableAgentSystemPrompt("motion-designer")
    expect(p1).toBe(p2)
    expect(p1).not.toMatch(/\{\{[A-Z0-9_]+\}\}/)
    expect(p1).toContain("You are the Motion designer")
  })
})
