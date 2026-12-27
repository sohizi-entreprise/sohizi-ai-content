import { db } from "@/db"
import { hfAssets } from "@/db/schema"
import type { ToolResult } from "@/agent/runtime"
import { listProjectReferences } from "@/hf-videos/features/references/repository"
import type { HfReferenceSummary } from "@/hf-videos/features/references/model"
import type { HfAssetRow } from "@/hf-videos/features/requests/model"
import { and, desc, eq } from "drizzle-orm"
import type { HfToolCallRecord } from "../../model"
import type { ListReferencesInput, SearchAssetsInput } from "./schema"

export type AssetToolsDeps = {
  queryProjectAssets: (
    projectId: string,
    input: SearchAssetsInput,
  ) => Promise<HfAssetRow[]>
  queryProjectReferences: (projectId: string) => Promise<HfReferenceSummary[]>
}

const defaultDeps: AssetToolsDeps = {
  async queryProjectAssets(projectId, input) {
    const conditions = [eq(hfAssets.projectId, projectId)]
    if (input.type) conditions.push(eq(hfAssets.type, input.type))
    if (input.usage) conditions.push(eq(hfAssets.usage, input.usage))
    if (input.source) conditions.push(eq(hfAssets.source, input.source))

    const rows = await db
      .select()
      .from(hfAssets)
      .where(and(...conditions))
      .orderBy(desc(hfAssets.createdAt))
      .limit(Math.min(200, (input.limit ?? 30) * 3))

    const needle = input.query?.trim().toLowerCase()
    const filtered = needle
      ? rows.filter((row) => {
          const haystacks = [
            row.name,
            row.usage,
            row.aiAnalysisMetadata?.summary ?? "",
            ...(row.aiAnalysisMetadata?.tags ?? []),
          ]
          return haystacks.some((h) => h.toLowerCase().includes(needle))
        })
      : rows

    return filtered.slice(0, input.limit ?? 30)
  },
  queryProjectReferences(projectId) {
    return listProjectReferences(projectId)
  },
}

let activeDeps: AssetToolsDeps = defaultDeps

export function setAssetToolsDepsForTests(
  overrides: Partial<AssetToolsDeps> | null,
): void {
  activeDeps = overrides ? { ...defaultDeps, ...overrides } : defaultDeps
}

export type AssetToolEnv = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
  toolCallId?: string
}

function record(
  env: AssetToolEnv,
  toolName: string,
  args: Record<string, unknown>,
  resultSummary: string,
  ok: boolean,
) {
  env.recordedToolCalls.push({
    toolCallId: env.toolCallId || `${toolName}-${Date.now()}`,
    toolName,
    args,
    resultSummary,
    ok,
  })
}

export async function searchAssetsFn(
  input: SearchAssetsInput,
  env: AssetToolEnv,
): Promise<ToolResult> {
  try {
    const rows = await activeDeps.queryProjectAssets(env.projectId, input)
    const assets = rows.map((row) => ({
      id: row.id,
      name: row.name,
      type: row.type,
      source: row.source,
      usage: row.usage,
      url: row.url,
      metadata: row.metadata,
      summary: row.aiAnalysisMetadata?.summary ?? null,
      tags: row.aiAnalysisMetadata?.tags ?? [],
    }))

    record(
      env,
      "searchAssets",
      {
        ...(input.query ? { query: input.query } : {}),
        ...(input.type ? { type: input.type } : {}),
        ...(input.usage ? { usage: input.usage } : {}),
      },
      `Found ${assets.length} project asset(s)`,
      true,
    )
    return { success: true, output: JSON.stringify({ assets }) }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Asset search failed"
    record(env, "searchAssets", {}, msg, false)
    return { success: false, output: msg }
  }
}

export async function listReferencesFn(
  input: ListReferencesInput,
  env: AssetToolEnv,
): Promise<ToolResult> {
  try {
    const all = await activeDeps.queryProjectReferences(env.projectId)
    const references = input.type
      ? all.filter((ref) => ref.type === input.type)
      : all

    record(
      env,
      "listReferences",
      input.type ? { type: input.type } : {},
      `Listed ${references.length} project reference(s)`,
      true,
    )
    return { success: true, output: JSON.stringify({ references }) }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Reference lookup failed"
    record(env, "listReferences", {}, msg, false)
    return { success: false, output: msg }
  }
}
