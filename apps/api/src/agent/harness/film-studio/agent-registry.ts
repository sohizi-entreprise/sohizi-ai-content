import { z } from "zod"
import { BaseTool, getToolSchemas } from "@/agent/runtime"
import { ModelConfig } from "./llm-client"
import { allTools } from "./tools/tool-registry"
import { supportedAgents } from "./constants"
import {
  explorerPrompt,
  webSearcherPrompt,
  mainAgentPrompt,
  fileSystemPrompt,
} from "./prompts"
import modelsTracker from "@/catalog/models-tracker"
import buildDoc from "./tools/api-build-doc"
import { apiFileSystemSchema } from "./tools/api-file-system/schema"

export type AgentName = (typeof supportedAgents)[number]

export type AgentDefinition = {
  name: AgentName
  description: string
  baseSystemPrompt: string
  tools: BaseTool<z.ZodType>[]
  modelConfig: ModelConfig
  modelId: string
  contextThreshold?: number // 0-1, defaults to 0.8 in the ContextManager
  summaryModelId: string // dedicated summarizer model
  subAgents: AgentName[]
}

const agentRegistry = new Map<string, AgentDefinition>()

export const getAgentDefinition = (
  name: AgentName,
): AgentDefinition | undefined => {
  return agentRegistry.get(name)
}

const registerAgent = (definition: AgentDefinition): void => {
  agentRegistry.set(definition.name, definition)
}

const mainAgentTools: BaseTool<z.ZodType>[] = [
  allTools.manageTodoListTool,
  allTools.assignTaskTool,
  allTools.provideStatusUpdateTool,
  allTools.askQuestionsTool,
  allTools.getArtifactTool,
  allTools.apiDocReadTool,
  allTools.apiFileSystemTool,
  allTools.apiMediaOperationsTool,
  allTools.apiVideoEditorTool,
  allTools.apiWebTool,
  allTools.recallMemoryTool,
  allTools.saveMemoryTool,
]

registerAgent({
  name: "main-agent",
  description: "The main agent for the application.",
  baseSystemPrompt: mainAgentPrompt
    .replace("{{FILE_SYSTEM_PROMPT}}", fileSystemPrompt)
    .replace("{{FILE_SYSTEM_API_DOC}}", buildFileApiDoc().trim()),
  tools: mainAgentTools,
  modelConfig: {
    tools: getToolSchemas(mainAgentTools),
    reasoningEffort: "medium",
    reasoningSummary: "auto",
    maxOutputTokens: 30000,
  },
  modelId: "", // Overridden by the model passed to the agent
  contextThreshold: 0.7,
  summaryModelId: modelsTracker.summarizer,
  subAgents: ["explorer"],
})

const explorerTools: BaseTool<z.ZodType>[] = [
  allTools.apiDocReadTool,
  allTools.apiFileSystemTool,
  allTools.provideStatusUpdateTool,
  allTools.getArtifactTool,
]

registerAgent({
  name: "explorer",
  description: "Explore the file system.",
  baseSystemPrompt: explorerPrompt + "\n\n" + fileSystemPrompt,
  tools: explorerTools,
  modelConfig: {
    tools: getToolSchemas(explorerTools),
    reasoningEffort: "low",
    reasoningSummary: "auto",
    maxOutputTokens: 3000,
  },
  modelId: modelsTracker.explorer,
  contextThreshold: 0.8,
  summaryModelId: modelsTracker.summarizer,
  subAgents: [],
})

const webSearcherTools: BaseTool<z.ZodType>[] = [
  allTools.apiDocReadTool,
  allTools.apiWebTool,
  allTools.getArtifactTool,
]

registerAgent({
  name: "web-searcher",
  description:
    "Search the live web and fetch public pages for current, cited information.",
  baseSystemPrompt: webSearcherPrompt,
  tools: webSearcherTools,
  modelConfig: {
    tools: getToolSchemas(webSearcherTools),
    reasoningEffort: "medium",
    reasoningSummary: "auto",
    maxOutputTokens: 4000,
  },
  modelId: modelsTracker.webSearcher,
  contextThreshold: 0.8,
  summaryModelId: modelsTracker.summarizer,
  subAgents: [],
})

function buildFileApiDoc() {
  return `
<documentation api="fileSystemAPI">
  ${buildDoc(apiFileSystemSchema)}
</documentation>
  `
}
