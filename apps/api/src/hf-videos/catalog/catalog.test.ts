import { describe, expect, it } from "bun:test"
import {
  HF_VIDEO_AGENT_NAMES,
  HF_VIDEO_AGENT_PLACEHOLDERS,
  loadAgentPromptTemplate,
  loadPrompt,
  loadStableAgentRolePrompt,
  renderAgentContextPrompt,
  renderAgentPrompt,
  type HfVideoAgentName,
  type HfVideoAgentPromptValues,
} from "./prompts"
import {
  HF_VIDEO_AGENT_MARKDOWN_SKILLS,
  HF_VIDEO_MARKDOWN_SKILL_NAMES,
  HF_VIDEO_SKILL_NAMES,
  loadAgentMarkdownSkills,
  loadAllHfVideoSkillsSummary,
  loadHfVideoSkill,
} from "./skills"

function placeholderValues<Agent extends HfVideoAgentName>(
  agent: Agent,
): HfVideoAgentPromptValues<Agent> {
  return Object.fromEntries(
    HF_VIDEO_AGENT_PLACEHOLDERS[agent].map((key) => [key, `${key}_VALUE`]),
  ) as HfVideoAgentPromptValues<Agent>
}

describe("hf-videos catalog prompts", () => {
  it("loads nested agent prompts and shared fragments", () => {
    expect(loadPrompt("agents/director")).toContain("You are the Director")
    expect(loadPrompt("fragments/worker-receipt")).toContain("Worker receipt")
    expect(loadPrompt("fragments/worker-receipt")).toContain("submitReceipt")
    expect(loadPrompt("fragments/untrusted-content")).toContain(
      "Untrusted content",
    )
  })

  it("splits stable role prefix (zero placeholders) from dynamic project context", () => {
    for (const agent of HF_VIDEO_AGENT_NAMES) {
      const stableRole = loadStableAgentRolePrompt(agent)
      expect(stableRole).toContain("Untrusted content")
      expect(stableRole).not.toMatch(/\{\{[A-Z0-9_]+\}\}/)

      const contextBlock = renderAgentContextPrompt(
        agent,
        placeholderValues(agent),
      )
      expect(contextBlock).not.toMatch(/\{\{[A-Z0-9_]+\}\}/)

      const template = loadAgentPromptTemplate(agent)
      const rendered = renderAgentPrompt(agent, placeholderValues(agent))

      expect(template).toContain("Untrusted content")
      expect(rendered).not.toMatch(/\{\{[A-Z0-9_]+\}\}/)
      for (const key of HF_VIDEO_AGENT_PLACEHOLDERS[agent]) {
        expect(rendered).toContain(`${key}_VALUE`)
        expect(contextBlock).toContain(`${key}_VALUE`)
      }
      if (agent === "director") {
        expect(template).not.toContain("Worker receipt")
        expect(stableRole).toContain("delegateTasks")
        expect(rendered).toContain("custom markdown is limited")
      } else {
        expect(template).toContain("Worker receipt")
        expect(stableRole).toContain("submitReceipt")
      }
    }
  })

  it("drops unbacked placeholders (MEMORY, TRANSCRIPT_DIGEST, SAMPLED_FRAMES, TRANSCRIPT)", () => {
    expect(HF_VIDEO_AGENT_PLACEHOLDERS.director).not.toContain("MEMORY")
    expect(HF_VIDEO_AGENT_PLACEHOLDERS["script-writer"]).not.toContain(
      "TRANSCRIPT_DIGEST",
    )
    expect(HF_VIDEO_AGENT_PLACEHOLDERS.reviewer).not.toContain("SAMPLED_FRAMES")
    expect(HF_VIDEO_AGENT_PLACEHOLDERS.reviewer).not.toContain("TRANSCRIPT")
  })

  it("fails when an agent placeholder is missing", () => {
    expect(() =>
      renderAgentPrompt("researcher", {
        BRIEF: "brief",
      } as HfVideoAgentPromptValues<"researcher">),
    ).toThrow("Missing prompt placeholder {{RESEARCH_QUESTIONS}}")
  })
})

describe("hf-videos catalog skills", () => {
  it("loads markdown skills without adding them to the live HyperFrames summary", () => {
    for (const name of HF_VIDEO_MARKDOWN_SKILL_NAMES) {
      expect(loadHfVideoSkill(name).length).toBeGreaterThan(200)
    }

    const summary = loadAllHfVideoSkillsSummary()
    expect(summary).toContain("HyperFrames")
    expect(summary).not.toContain("Chat markdown")
    expect(HF_VIDEO_SKILL_NAMES).toHaveLength(4)
  })

  it("loads the always-on markdown skills for each agent", () => {
    expect(loadAgentMarkdownSkills("director")).toContain("Chat markdown")
    expect(loadAgentMarkdownSkills("director")).toContain("Brief document")
    expect(loadAgentMarkdownSkills("storyboarder")).toContain(
      "Storyboard document",
    )
    expect(loadAgentMarkdownSkills("reviewer")).toContain("Review document")
    expect(HF_VIDEO_AGENT_MARKDOWN_SKILLS.planner).toEqual([
      "koli-markdown",
      "document-plan",
    ])
  })
})
