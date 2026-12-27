import type { ToolResult } from "@/agent/runtime"
import { getProjectById } from "@/hf-videos/features/projects/service"
import {
  batchTimelineOperations,
  deepMergeRecord,
  deleteClips,
  getClipDetail,
  getCompositionState,
  manageTracks,
  patchClip,
  queryTimelineAtTime,
  rippleShiftTimeline,
  splitClip,
  updateProjectSettings,
  upsertClips,
} from "@/hf-videos/features/timeline/service"
import type { HfToolCallRecord } from "../../model"
import type {
  BatchTimelineOperationsInput,
  DeleteClipsInput,
  GetClipDetailInput,
  ManageTracksInput,
  PatchClipInput,
  QueryTimelineAtTimeInput,
  RippleShiftTimelineInput,
  SplitClipInput,
  UpdateCompositionSettingsInput,
  UpsertClipsInput,
} from "./schema"

export type TimelineToolEnv = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
  toolCallId?: string
}

export { deepMergeRecord }

function record(
  env: TimelineToolEnv,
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

function toolError(err: unknown): string {
  return err instanceof Error ? err.message : "Timeline tool failed"
}

export async function getProjectStateFn(
  env: TimelineToolEnv,
): Promise<ToolResult> {
  const project = await getProjectById(env.projectId)
  if (!project) {
    return { success: false, output: `Project ${env.projectId} not found` }
  }
  const summary = {
    id: project.id,
    title: project.title,
    status: project.status,
    thumbnailUrl: project.thumbnailUrl,
    brief: project.brief,
    fromTemplateId: project.fromTemplateId,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  }
  record(
    env,
    "getProjectState",
    {},
    `Read project "${project.title}" (${project.status})`,
    true,
  )
  return { success: true, output: JSON.stringify(summary) }
}

export async function getCompositionStateFn(
  env: TimelineToolEnv,
): Promise<ToolResult> {
  try {
    const summary = await getCompositionState(env.projectId)
    record(
      env,
      "getCompositionState",
      {},
      `Read composition (${summary.clips.length} clips, ${summary.tracks.length} tracks, ${summary.composition.durationSeconds}s)`,
      true,
    )
    return { success: true, output: JSON.stringify(summary) }
  } catch (err) {
    return { success: false, output: toolError(err) }
  }
}

export async function updateCompositionSettingsFn(
  input: UpdateCompositionSettingsInput,
  env: TimelineToolEnv,
): Promise<ToolResult> {
  const { bundle, lintSummary } = await updateProjectSettings(
    env.projectId,
    input,
  )
  record(
    env,
    "updateCompositionSettings",
    input as Record<string, unknown>,
    `Updated composition settings (${bundle.composition.width}x${bundle.composition.height}, ${bundle.composition.durationSeconds}s, lint ok=${lintSummary.ok})`,
    lintSummary.ok,
  )
  return {
    success: true,
    output: JSON.stringify({
      status: "updated",
      durationSeconds: bundle.composition.durationSeconds,
      width: bundle.composition.width,
      height: bundle.composition.height,
      currentRevision: bundle.composition.currentRevision,
      lintSummary,
    }),
  }
}

export async function upsertClipsFn(
  input: UpsertClipsInput,
  env: TimelineToolEnv,
): Promise<ToolResult> {
  const { clips } = input
  const { bundle, lintSummary } = await upsertClips(env.projectId, clips)
  record(
    env,
    "upsertClips",
    { clipKeys: clips.map((clip) => clip.clipKey), count: clips.length },
    `Upserted ${clips.length} clip(s): ${clips.map((clip) => clip.clipKey).join(", ")} (lint errors: ${lintSummary.errorCount})`,
    lintSummary.ok,
  )
  return {
    success: true,
    output: JSON.stringify({
      status: "compiled",
      upsertedClipKeys: clips.map((clip) => clip.clipKey),
      totalClips: bundle.clips.length,
      durationSeconds: bundle.composition.durationSeconds,
      currentRevision: bundle.composition.currentRevision,
      lintSummary,
    }),
  }
}

export async function deleteClipsFn(
  input: DeleteClipsInput,
  env: TimelineToolEnv,
): Promise<ToolResult> {
  const { deletedCount, bundle, lintSummary } = await deleteClips(
    env.projectId,
    input.clipKeys,
  )
  record(
    env,
    "deleteClips",
    { clipKeys: input.clipKeys },
    `Deleted ${deletedCount} clip(s): ${input.clipKeys.join(", ")}`,
    lintSummary.ok,
  )
  return {
    success: true,
    output: JSON.stringify({
      status: "deleted",
      deletedCount,
      remainingClips: bundle.clips.length,
      currentRevision: bundle.composition.currentRevision,
      lintSummary,
    }),
  }
}

export async function getClipDetailFn(
  input: GetClipDetailInput,
  env: TimelineToolEnv,
): Promise<ToolResult> {
  try {
    const detail = await getClipDetail(env.projectId, input.clipKey)
    record(
      env,
      "getClipDetail",
      { clipKey: input.clipKey },
      `Read clip "${detail.clipKey}" (${detail.type}, ${detail.startTime}s–${detail.endTime}s)`,
      true,
    )
    return { success: true, output: JSON.stringify(detail) }
  } catch (err) {
    return { success: false, output: toolError(err) }
  }
}

export async function queryTimelineAtTimeFn(
  input: QueryTimelineAtTimeInput,
  env: TimelineToolEnv,
): Promise<ToolResult> {
  try {
    const payload = await queryTimelineAtTime(env.projectId, input)
    record(
      env,
      "queryTimelineAtTime",
      { startTime: input.startTime, endTime: input.endTime },
      `Queried timeline at ${payload.window.startTime}s–${payload.window.endTime}s (${payload.activeClips.length} active clip(s))`,
      true,
    )
    return { success: true, output: JSON.stringify(payload) }
  } catch (err) {
    return { success: false, output: toolError(err) }
  }
}

export async function patchClipFn(
  input: PatchClipInput,
  env: TimelineToolEnv,
): Promise<ToolResult> {
  try {
    const result = await patchClip(env.projectId, input)
    record(
      env,
      "patchClip",
      { clipKey: input.clipKey },
      `Patched clip "${input.clipKey}" (lint ok=${result.lintSummary.ok})`,
      result.lintSummary.ok,
    )
    return { success: true, output: JSON.stringify(result) }
  } catch (err) {
    const message = toolError(err)
    record(env, "patchClip", { clipKey: input.clipKey }, message, false)
    return { success: false, output: message }
  }
}

export async function splitClipFn(
  input: SplitClipInput,
  env: TimelineToolEnv,
): Promise<ToolResult> {
  try {
    const result = await splitClip(env.projectId, input)
    record(
      env,
      "splitClip",
      { clipKey: input.clipKey, splitTime: input.splitTime },
      `Split "${input.clipKey}" at ${input.splitTime}s into "${result.leftClip.clipKey}" (${result.leftClip.durationSeconds}s) and "${result.rightClip.clipKey}" (${result.rightClip.durationSeconds}s)`,
      result.lintSummary.ok,
    )
    return { success: true, output: JSON.stringify(result) }
  } catch (err) {
    const message = toolError(err)
    record(
      env,
      "splitClip",
      { clipKey: input.clipKey, splitTime: input.splitTime },
      message,
      false,
    )
    return { success: false, output: message }
  }
}

export async function rippleShiftTimelineFn(
  input: RippleShiftTimelineInput,
  env: TimelineToolEnv,
): Promise<ToolResult> {
  try {
    const result = await rippleShiftTimeline(env.projectId, input)
    record(
      env,
      "rippleShiftTimeline",
      input as unknown as Record<string, unknown>,
      result.status === "unchanged"
        ? "No shift applied (deltaSeconds is 0)."
        : `Ripple-shifted ${result.shiftedCount} clip(s) from ${input.fromTime}s by ${input.deltaSeconds}s`,
      result.lintSummary.ok,
    )
    return { success: true, output: JSON.stringify(result) }
  } catch (err) {
    const message = toolError(err)
    record(
      env,
      "rippleShiftTimeline",
      input as unknown as Record<string, unknown>,
      message,
      false,
    )
    return { success: false, output: message }
  }
}

export async function manageTracksFn(
  input: ManageTracksInput,
  env: TimelineToolEnv,
): Promise<ToolResult> {
  try {
    const result = await manageTracks(env.projectId, input)
    record(
      env,
      "manageTracks",
      { operationCount: input.operations.length },
      `Applied ${result.operations.length} track operation(s) (${result.tracks.length} tracks total)`,
      result.lintSummary.ok,
    )
    return { success: true, output: JSON.stringify(result) }
  } catch (err) {
    const message = toolError(err)
    record(
      env,
      "manageTracks",
      { operationCount: input.operations.length },
      message,
      false,
    )
    return { success: false, output: message }
  }
}

export async function batchTimelineOperationsFn(
  input: BatchTimelineOperationsInput,
  env: TimelineToolEnv,
): Promise<ToolResult> {
  try {
    const result = await batchTimelineOperations(env.projectId, input)
    record(
      env,
      "batchTimelineOperations",
      { operationCount: input.operations.length },
      `Executed ${result.appliedOperations.length} batch timeline operation(s) (lint ok=${result.lintSummary.ok})`,
      result.lintSummary.ok,
    )
    return { success: true, output: JSON.stringify(result) }
  } catch (err) {
    return { success: false, output: toolError(err) }
  }
}
