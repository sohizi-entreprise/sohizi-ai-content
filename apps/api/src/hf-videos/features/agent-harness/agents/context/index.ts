import {
  loadStableAgentRolePrompt,
  type HfVideoAgentName,
} from "@/hf-videos/catalog/prompts"
import {
  loadHfVideoSkill,
  type HfVideoCatalogSkillName,
  type HfVideoSkillName,
} from "@/hf-videos/catalog/skills"
import { getHfAgentDefinition } from "../registry"

/**
 * Builds the 100% static, deterministic system prompt for an agent role.
 * Contains ONLY role rules + preloaded skills (no dynamic project text) so
 * parallel sub-agents of the same role hit the exact same prompt cache prefix.
 */
export function buildStableAgentSystemPrompt(
  agentName: HfVideoAgentName,
  extraSkills?: readonly HfVideoSkillName[],
): string {
  const def = getHfAgentDefinition(agentName)
  const roleHeader = loadStableAgentRolePrompt(agentName)

  const skillNames: HfVideoCatalogSkillName[] = [...def.skills.preload]
  if (extraSkills) {
    for (const s of extraSkills) {
      if (!skillNames.includes(s)) {
        skillNames.push(s)
      }
    }
  }

  if (skillNames.length === 0) {
    return roleHeader
  }

  const skillBlocks = skillNames
    .map((name) => loadHfVideoSkill(name))
    .join("\n\n---\n\n")

  return `${roleHeader}\n\n---\n\n${skillBlocks}`
}

export * from "./snapshot"
export * from "./director-context"
export * from "./worker-context"
export * from "./system-prompt"
