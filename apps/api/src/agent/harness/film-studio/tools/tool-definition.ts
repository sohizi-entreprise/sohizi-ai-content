import { z } from "zod"
import {
  BaseTool as RuntimeBaseTool,
  buildBaseTool as runtimeBuildBaseTool,
  getToolSchemas,
  type BaseToolDefinition as RuntimeBaseToolDefinition,
  type DefaultCustomChunk,
  type ToolExecutionOptions as RuntimeToolExecutionOptions,
  type ToolResult as RuntimeToolResult,
} from "@/agent/runtime"
import type { Session } from "../session"

export type ToolResult = RuntimeToolResult<DefaultCustomChunk>
export type ToolExecutionOptions = RuntimeToolExecutionOptions<Session>
export type BaseToolDefinition<T extends z.ZodType> = RuntimeBaseToolDefinition<
  T,
  Session,
  DefaultCustomChunk
>
export type BaseTool<T extends z.ZodType = z.ZodType> = RuntimeBaseTool<
  T,
  Session,
  DefaultCustomChunk
>

export const BaseTool = RuntimeBaseTool
export const buildBaseTool = <T extends z.ZodType>(
  params: BaseToolDefinition<T>,
): BaseTool<T> => runtimeBuildBaseTool<T, Session, DefaultCustomChunk>(params)

export { getToolSchemas }
