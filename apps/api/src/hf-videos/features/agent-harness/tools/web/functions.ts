import type { ToolResult } from "@/agent/runtime"
import { classifyWebError } from "@/features/capacity/classify"
import { runWithCapacity } from "@/features/capacity/router"
import {
  tavilyExtract,
  tavilySearch,
  type TavilyExtractInput,
  type TavilySearchInput,
} from "@/lib/tavily-client"
import type { HfToolCallRecord } from "../../model"
import { getErrorMessage } from "@/utils/get-error-message"
import type { WebExtractInput, WebSearchInput } from "./schema"

const WEB_TOOL_TIMEOUT_MS = 60_000

export type WebToolDeps = {
  search: (input: TavilySearchInput, signal?: AbortSignal) => Promise<string>
  extract: (input: TavilyExtractInput, signal?: AbortSignal) => Promise<string>
}

const defaultWebToolDeps: WebToolDeps = {
  async search(input, signal) {
    try {
      return await runWithCapacity({
        task: "web.search",
        leaseTtlMs: WEB_TOOL_TIMEOUT_MS,
        waitMs: WEB_TOOL_TIMEOUT_MS,
        signal,
        classify: classifyWebError,
        run: ({ account }) => tavilySearch(account.credential, input, signal),
      })
    } catch (err) {
      const fallbackKey = process.env.TAVILY_API_KEY
      if (fallbackKey) {
        return tavilySearch(fallbackKey, input, signal)
      }
      throw err
    }
  },
  async extract(input, signal) {
    try {
      return await runWithCapacity({
        task: "web.extract",
        leaseTtlMs: WEB_TOOL_TIMEOUT_MS,
        waitMs: WEB_TOOL_TIMEOUT_MS,
        signal,
        classify: classifyWebError,
        run: ({ account }) => tavilyExtract(account.credential, input, signal),
      })
    } catch (err) {
      const fallbackKey = process.env.TAVILY_API_KEY
      if (fallbackKey) {
        return tavilyExtract(fallbackKey, input, signal)
      }
      throw err
    }
  },
}

let webToolDeps: WebToolDeps = defaultWebToolDeps

export function setWebToolDepsForTests(
  overrides: Partial<WebToolDeps> | null,
): void {
  webToolDeps = overrides
    ? { ...defaultWebToolDeps, ...overrides }
    : defaultWebToolDeps
}

export type WebToolEnv = {
  recordedToolCalls: HfToolCallRecord[]
  abortSignal?: AbortSignal
  toolCallId?: string
}

const MARKDOWN_IMAGE_REGEX = /!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/gi
const DIRECT_IMAGE_URL_REGEX =
  /https?:\/\/[^\s"'<>)]+\.(?:png|jpe?g|gif|webp|svg|avif)(?:\?[^\s"'<>)]*)?/gi

export function extractImagePreviewUrls(markdown: string): string[] {
  const seen = new Set<string>()
  for (const match of markdown.matchAll(MARKDOWN_IMAGE_REGEX)) {
    if (match[1]) seen.add(match[1])
  }
  for (const match of markdown.matchAll(DIRECT_IMAGE_URL_REGEX)) {
    if (match[0]) seen.add(match[0])
  }
  return Array.from(seen)
}

export async function webSearchFn(
  input: WebSearchInput,
  env: WebToolEnv,
): Promise<ToolResult> {
  try {
    const content = await webToolDeps.search(
      {
        query: input.query,
        include_images: input.includeImages,
      },
      env.abortSignal,
    )
    const imagePreviews = input.includeImages
      ? extractImagePreviewUrls(content)
      : []

    env.recordedToolCalls.push({
      toolCallId: env.toolCallId || `web-search-${Date.now()}`,
      toolName: "webSearch",
      args: { query: input.query, includeImages: input.includeImages },
      resultSummary: `Searched web for "${input.query}" (${imagePreviews.length} image(s))`,
      ok: true,
    })

    return {
      success: true,
      output: JSON.stringify({
        query: input.query,
        content,
        imagePreviews,
      }),
    }
  } catch (error) {
    const message = getErrorMessage(error, "Web search failed")
    env.recordedToolCalls.push({
      toolCallId: env.toolCallId || `web-search-${Date.now()}`,
      toolName: "webSearch",
      args: { query: input.query },
      resultSummary: `Web search failed: ${message}`,
      ok: false,
    })
    return {
      success: false,
      output: message,
    }
  }
}

export async function webExtractFn(
  input: WebExtractInput,
  env: WebToolEnv,
): Promise<ToolResult> {
  try {
    const content = await webToolDeps.extract(
      {
        urls: input.urls,
        query: input.query,
      },
      env.abortSignal,
    )
    const imagePreviews = input.includeImages
      ? extractImagePreviewUrls(content)
      : []

    env.recordedToolCalls.push({
      toolCallId: env.toolCallId || `web-extract-${Date.now()}`,
      toolName: "webExtract",
      args: {
        urls: input.urls,
        query: input.query,
        includeImages: input.includeImages,
      },
      resultSummary: `Extracted ${input.urls.length} URL(s) (${imagePreviews.length} image preview(s))`,
      ok: true,
    })

    return {
      success: true,
      output: JSON.stringify({
        urls: input.urls,
        content,
        imagePreviews,
      }),
    }
  } catch (error) {
    const message = getErrorMessage(error, "Web page extraction failed")
    env.recordedToolCalls.push({
      toolCallId: env.toolCallId || `web-extract-${Date.now()}`,
      toolName: "webExtract",
      args: { urls: input.urls },
      resultSummary: `Web extract failed: ${message}`,
      ok: false,
    })
    return {
      success: false,
      output: message,
    }
  }
}
