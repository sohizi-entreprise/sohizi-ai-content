import { BadRequest, NotFound } from "@/features/error"
import {
  HF_ASPECT_RATIO_DIMENSIONS,
  hfClipSpecSchema,
  type HfClipSpec,
  type HfLintSummary,
} from "@/hf-videos/libs/composition-spec"
import {
  compileCompositionToHtml,
  validateCompiledHyperframeHtml,
} from "@/hf-videos/libs/compiler"
import { withProjectMutationLock } from "@/hf-videos/libs/project-lock"
import type {
  BatchTimelineOperationsInput,
  ManageTracksInput,
  PatchClipInput,
  RippleShiftTimelineInput,
  SplitClipInput,
} from "../agent-harness/tools/timeline/schema"
import { listProjectFonts } from "../fonts/repository"
import type { HfProjectBundle } from "../projects/model"
import type { HfVideoRevisionSnapshot } from "../revisions/model"
import type {
  HfClipRow,
  HfCompositionRow,
  HfTrackRow,
  UpdateHfProjectInput,
  UpsertHfClipInput,
} from "./model"
import {
  computeSplitSpecs,
  deepMergeRecord,
  generateRightClipKey,
  rescaleCameraRigForDimensions,
  rescaleClipSpecForDimensions,
  trackTypeForClip,
} from "./model"
import * as timelineRepo from "./repository"

async function loadBundle(projectId: string): Promise<HfProjectBundle> {
  const { requireProjectBundle } = await import("../projects/service")
  return requireProjectBundle(projectId)
}

async function saveRevision(input: {
  compositionId: string
  revisionNumber: number
  label: string
  specSnapshot: HfVideoRevisionSnapshot
  compiledHtml: string
  lintSummary: HfLintSummary
}) {
  const { insertRevision } = await import("../revisions/service")
  return insertRevision(input)
}

async function setProjectStatus(projectId: string, status: "ready" | "draft") {
  const { updateProjectRow } = await import("../projects/service")
  await updateProjectRow(projectId, { status })
}

async function setProjectTitle(projectId: string, title: string) {
  const { updateProjectRow } = await import("../projects/service")
  await updateProjectRow(projectId, { title })
}

export async function getCompositionByProjectId(projectId: string) {
  return timelineRepo.getCompositionByProjectId(projectId)
}

export async function listTracks(compositionId: string) {
  return timelineRepo.listTracksByCompositionId(compositionId)
}

export async function listClips(compositionId: string) {
  return timelineRepo.listClipsByCompositionId(compositionId)
}

export async function ensureTrackForClipType(
  compositionId: string,
  clipType: Parameters<typeof trackTypeForClip>[0],
  preferredTrackIndex?: number,
  executor?: timelineRepo.TimelineExecutor,
) {
  const tracks = await timelineRepo.listTracksByCompositionId(compositionId)
  const targetTrackType = trackTypeForClip(clipType)
  const byType = tracks.find((track) => track.type === targetTrackType)
  if (byType) return byType

  if (preferredTrackIndex != null) {
    const byIdx = tracks.find(
      (track) => track.trackIndex === preferredTrackIndex,
    )
    if (byIdx) return byIdx
  }

  const nextTrackIndex =
    tracks.length > 0
      ? Math.max(...tracks.map((track) => track.trackIndex)) + 1
      : 1

  return timelineRepo.createTrackRow(
    {
      compositionId,
      name: `${targetTrackType} track`,
      type: targetTrackType,
      trackIndex: nextTrackIndex,
      zIndex: targetTrackType === "motion-graphic" ? 30 : 20,
      parallaxFactor: 1,
    },
    executor,
  )
}

function buildRevisionSnapshot(
  composition: HfCompositionRow,
  tracks: HfTrackRow[],
  clips: HfClipRow[],
): HfVideoRevisionSnapshot {
  return {
    aspectRatio: composition.aspectRatio,
    width: composition.width,
    height: composition.height,
    fps: composition.fps,
    durationSeconds: composition.durationSeconds,
    backgroundColor: composition.backgroundColor,
    motionBlur: composition.motionBlur,
    styleTokens: composition.styleTokens,
    cameraRig: composition.cameraRig,
    transitions: composition.transitions,
    variables: composition.variables,
    variableValues: composition.variableValues,
    tracks: tracks.map((track) => ({
      id: track.id,
      name: track.name,
      type: track.type,
      trackIndex: track.trackIndex,
      zIndex: track.zIndex,
      parallaxFactor: track.parallaxFactor,
      muted: track.muted,
      hidden: track.hidden,
      locked: track.locked,
    })),
    clips: clips.map((clip) => ({
      id: clip.id,
      trackId: clip.trackId,
      clipKey: clip.clipKey,
      name: clip.name,
      type: clip.type,
      startTime: clip.startTime,
      startAnchor: clip.startAnchor,
      durationSeconds: clip.durationSeconds,
      zIndex: clip.zIndex,
      parallaxDepth: clip.parallaxDepth,
      spec: clip.spec,
    })),
  }
}

export async function recompileAndValidateProject(
  projectId: string,
  options?: { saveRevision?: boolean; revisionLabel?: string },
): Promise<{
  bundle: HfProjectBundle
  compiledHtml: string
  lintSummary: HfLintSummary
}> {
  const bundle = await loadBundle(projectId)
  const { project, composition, tracks, clips } = bundle
  const trackById = new Map(tracks.map((track) => [track.id, track]))

  const visibleClips = clips.filter((clip) => {
    const track = trackById.get(clip.trackId)
    return !track?.hidden
  })

  const maxClipEnd =
    visibleClips.length > 0
      ? Math.max(
          ...visibleClips.map((clip) => clip.startTime + clip.durationSeconds),
        )
      : 0
  const effectiveDuration = Math.max(composition.durationSeconds, maxClipEnd, 1)

  const fonts = await listProjectFonts(projectId)
  const compiledHtml = compileCompositionToHtml({
    fonts,
    projectId: project.id,
    title: project.title,
    width: composition.width,
    height: composition.height,
    fps: composition.fps,
    durationSeconds: effectiveDuration,
    backgroundColor: composition.backgroundColor,
    motionBlur: composition.motionBlur,
    styleTokens: composition.styleTokens,
    cameraRig: composition.cameraRig,
    transitions: composition.transitions,
    variables: composition.variables,
    variableValues: composition.variableValues,
    clips: visibleClips
      .filter((clip) => {
        const track = trackById.get(clip.trackId)
        if (track?.muted && clip.type === "audio") return false
        return true
      })
      .map((clip) => {
        const track = trackById.get(clip.trackId)
        const isTrackMuted = Boolean(track?.muted)
        const spec =
          isTrackMuted && clip.spec.kind === "video"
            ? { ...clip.spec, hasAudio: false, volume: 0 }
            : clip.spec

        return {
          id: clip.id,
          clipKey: clip.clipKey,
          name: clip.name,
          type: clip.type,
          startTime: clip.startTime,
          startAnchor: clip.startAnchor,
          durationSeconds: clip.durationSeconds,
          zIndex: clip.zIndex,
          parallaxDepth: clip.parallaxDepth,
          trackIndex: track?.trackIndex ?? 1,
          trackParallaxFactor: track?.parallaxFactor ?? 1,
          spec,
        }
      }),
  })

  const lintSummary = await validateCompiledHyperframeHtml(compiledHtml)
  const nextRevision = options?.saveRevision
    ? composition.currentRevision + 1
    : composition.currentRevision

  await timelineRepo.updateCompositionRow(composition.id, {
    durationSeconds: effectiveDuration,
    compiledHtml,
    lintSummary,
    currentRevision: nextRevision,
  })
  await setProjectStatus(project.id, lintSummary.ok ? "ready" : "draft")

  if (options?.saveRevision) {
    await saveRevision({
      compositionId: composition.id,
      revisionNumber: nextRevision,
      label: options.revisionLabel ?? "Timeline update",
      specSnapshot: buildRevisionSnapshot(
        { ...composition, durationSeconds: effectiveDuration },
        tracks,
        clips,
      ),
      compiledHtml,
      lintSummary,
    })
  }

  const refreshed = await loadBundle(projectId)
  return { bundle: refreshed, compiledHtml, lintSummary }
}

export async function updateProjectSettings(
  projectId: string,
  input: UpdateHfProjectInput,
) {
  return withProjectMutationLock(projectId, async () => {
    const existing = await loadBundle(projectId)
    const { composition } = existing

    const nextAspectRatio = input.aspectRatio ?? composition.aspectRatio
    const dims = HF_ASPECT_RATIO_DIMENSIONS[nextAspectRatio]
    const dimensionsChanged =
      input.aspectRatio !== undefined &&
      (dims.width !== composition.width || dims.height !== composition.height)

    const scaleX = dimensionsChanged ? dims.width / composition.width : 1
    const scaleY = dimensionsChanged ? dims.height / composition.height : 1

    const mergedStyleTokens = input.styleTokens
      ? { ...composition.styleTokens, ...input.styleTokens }
      : composition.styleTokens

    const nextCameraRig =
      input.cameraRig !== undefined
        ? input.cameraRig
        : dimensionsChanged
          ? rescaleCameraRigForDimensions(composition.cameraRig, scaleX, scaleY)
          : undefined

    if (input.title !== undefined) {
      await setProjectTitle(projectId, input.title)
    }

    await timelineRepo.updateCompositionRow(composition.id, {
      ...(input.aspectRatio !== undefined
        ? {
            aspectRatio: nextAspectRatio,
            width: dims.width,
            height: dims.height,
          }
        : {}),
      ...(input.durationSeconds !== undefined
        ? { durationSeconds: input.durationSeconds }
        : {}),
      ...(input.fps !== undefined ? { fps: input.fps } : {}),
      ...(input.backgroundColor !== undefined
        ? { backgroundColor: input.backgroundColor }
        : {}),
      ...(input.motionBlur !== undefined
        ? { motionBlur: input.motionBlur }
        : {}),
      styleTokens: mergedStyleTokens,
      ...(nextCameraRig !== undefined ? { cameraRig: nextCameraRig } : {}),
      ...(input.transitions !== undefined
        ? { transitions: input.transitions }
        : {}),
      ...(input.variables !== undefined ? { variables: input.variables } : {}),
      ...(input.variableValues !== undefined
        ? {
            variableValues: {
              ...composition.variableValues,
              ...input.variableValues,
            },
          }
        : {}),
    })

    if (dimensionsChanged && existing.clips.length > 0) {
      for (const clip of existing.clips) {
        const rescaledSpec = rescaleClipSpecForDimensions(
          clip.spec,
          scaleX,
          scaleY,
        )
        if (rescaledSpec !== clip.spec) {
          await timelineRepo.upsertClipRow({
            compositionId: composition.id,
            trackId: clip.trackId,
            clipKey: clip.clipKey,
            name: clip.name,
            type: clip.type,
            startTime: clip.startTime,
            startAnchor: clip.startAnchor,
            durationSeconds: clip.durationSeconds,
            zIndex: clip.zIndex,
            parallaxDepth: clip.parallaxDepth,
            spec: rescaledSpec,
          })
        }
      }
    }

    return recompileAndValidateProject(projectId, {
      saveRevision: true,
      revisionLabel: "Updated project settings",
    })
  })
}

export async function upsertClips(
  projectId: string,
  clips: UpsertHfClipInput[],
) {
  return withProjectMutationLock(projectId, async () => {
    const bundle = await loadBundle(projectId)
    for (const clip of clips) {
      const track = await ensureTrackForClipType(
        bundle.composition.id,
        clip.spec.kind,
        clip.trackIndex,
      )
      await timelineRepo.upsertClipRow({
        compositionId: bundle.composition.id,
        trackId: track.id,
        clipKey: clip.clipKey,
        name: clip.name,
        type: clip.spec.kind,
        startTime: clip.startTime,
        startAnchor: clip.startAnchor ?? null,
        durationSeconds: clip.durationSeconds,
        zIndex: clip.zIndex,
        parallaxDepth: clip.parallaxDepth,
        spec: clip.spec,
      })
    }

    return recompileAndValidateProject(projectId, {
      saveRevision: true,
      revisionLabel: `Upserted ${clips.length} clip(s)`,
    })
  })
}

export async function deleteClips(projectId: string, clipKeys: string[]) {
  return withProjectMutationLock(projectId, async () => {
    const bundle = await loadBundle(projectId)
    const deletedCount = await timelineRepo.deleteClipsByKeys(
      bundle.composition.id,
      clipKeys,
    )
    const compiled = await recompileAndValidateProject(projectId, {
      saveRevision: true,
      revisionLabel: `Deleted ${deletedCount} clip(s)`,
    })
    return { deletedCount, ...compiled }
  })
}

export async function getCompositionState(projectId: string) {
  const bundle = await loadBundle(projectId)
  const trackById = new Map(bundle.tracks.map((track) => [track.id, track]))
  return {
    composition: {
      id: bundle.composition.id,
      projectId: bundle.composition.projectId,
      aspectRatio: bundle.composition.aspectRatio,
      width: bundle.composition.width,
      height: bundle.composition.height,
      fps: bundle.composition.fps,
      durationSeconds: bundle.composition.durationSeconds,
      backgroundColor: bundle.composition.backgroundColor,
      motionBlur: bundle.composition.motionBlur,
      styleTokens: bundle.composition.styleTokens,
      cameraRig: bundle.composition.cameraRig,
      transitions: bundle.composition.transitions,
      variables: bundle.composition.variables,
      variableValues: bundle.composition.variableValues,
      currentRevision: bundle.composition.currentRevision,
      lintSummary: bundle.composition.lintSummary,
    },
    tracks: bundle.tracks.map((track) => ({
      id: track.id,
      name: track.name,
      type: track.type,
      trackIndex: track.trackIndex,
      zIndex: track.zIndex,
      parallaxFactor: track.parallaxFactor,
      muted: track.muted,
      hidden: track.hidden,
      locked: track.locked,
    })),
    clips: bundle.clips.map((clip) => ({
      clipKey: clip.clipKey,
      name: clip.name,
      type: clip.type,
      trackId: clip.trackId,
      trackIndex: trackById.get(clip.trackId)?.trackIndex ?? null,
      startTime: clip.startTime,
      endTime: Number((clip.startTime + clip.durationSeconds).toFixed(3)),
      startAnchor: clip.startAnchor,
      durationSeconds: clip.durationSeconds,
      zIndex: clip.zIndex,
      parallaxDepth: clip.parallaxDepth,
    })),
  }
}

export async function getClipDetail(projectId: string, clipKey: string) {
  const bundle = await loadBundle(projectId)
  const clip = bundle.clips.find((item) => item.clipKey === clipKey)
  if (!clip) throw new NotFound(`Clip "${clipKey}" not found on composition`)
  const track = bundle.tracks.find((item) => item.id === clip.trackId)
  return {
    id: clip.id,
    compositionId: clip.compositionId,
    clipKey: clip.clipKey,
    name: clip.name,
    type: clip.type,
    trackId: clip.trackId,
    trackIndex: track?.trackIndex ?? null,
    trackName: track?.name ?? null,
    startTime: clip.startTime,
    endTime: Number((clip.startTime + clip.durationSeconds).toFixed(3)),
    startAnchor: clip.startAnchor,
    durationSeconds: clip.durationSeconds,
    zIndex: clip.zIndex,
    parallaxDepth: clip.parallaxDepth,
    spec: clip.spec,
  }
}

export async function queryTimelineAtTime(
  projectId: string,
  input: { startTime: number; endTime?: number },
) {
  const bundle = await loadBundle(projectId)
  const queryStart = input.startTime
  const queryEnd = input.endTime ?? input.startTime
  const trackById = new Map(bundle.tracks.map((track) => [track.id, track]))

  const activeClips = bundle.clips
    .filter((clip) => {
      const clipEnd = clip.startTime + clip.durationSeconds
      return clip.startTime <= queryEnd && clipEnd >= queryStart
    })
    .map((clip) => {
      const track = trackById.get(clip.trackId)
      return {
        clipKey: clip.clipKey,
        name: clip.name,
        type: clip.type,
        trackId: clip.trackId,
        trackIndex: track?.trackIndex ?? null,
        trackName: track?.name ?? null,
        trackMuted: track?.muted ?? false,
        trackHidden: track?.hidden ?? false,
        startTime: clip.startTime,
        endTime: Number((clip.startTime + clip.durationSeconds).toFixed(3)),
        durationSeconds: clip.durationSeconds,
        zIndex: clip.zIndex,
        parallaxDepth: clip.parallaxDepth,
        spec: clip.spec,
      }
    })

  const activeCameraWaypoints = (
    bundle.composition.cameraRig?.waypoints ?? []
  ).filter((waypoint) => {
    const waypointEnd = waypoint.time + (waypoint.dwellSeconds ?? 0)
    return waypoint.time <= queryEnd && waypointEnd >= queryStart
  })

  const activeTransitions = (bundle.composition.transitions ?? []).filter(
    (transition) => {
      const transitionEnd = transition.time + transition.duration
      return transition.time <= queryEnd && transitionEnd >= queryStart
    },
  )

  return {
    window: { startTime: queryStart, endTime: queryEnd },
    durationSeconds: bundle.composition.durationSeconds,
    tracks: bundle.tracks.map((track) => ({
      id: track.id,
      name: track.name,
      type: track.type,
      trackIndex: track.trackIndex,
      zIndex: track.zIndex,
      parallaxFactor: track.parallaxFactor,
      muted: track.muted,
      hidden: track.hidden,
      locked: track.locked,
    })),
    activeClips,
    activeCameraWaypoints,
    activeTransitions,
  }
}

export async function patchClip(projectId: string, input: PatchClipInput) {
  return withProjectMutationLock(projectId, async () => {
    const bundle = await loadBundle(projectId)
    const existing = bundle.clips.find((clip) => clip.clipKey === input.clipKey)
    if (!existing) {
      throw new NotFound(`Clip "${input.clipKey}" not found on composition`)
    }

    let nextSpec: HfClipSpec = existing.spec
    if (input.specPatch) {
      const merged = deepMergeRecord(
        existing.spec as unknown as Record<string, unknown>,
        input.specPatch,
      )
      const parsed = hfClipSpecSchema.safeParse(merged)
      if (!parsed.success) {
        throw new BadRequest(
          `Invalid specPatch for clip "${input.clipKey}": ${parsed.error.message}`,
        )
      }
      nextSpec = parsed.data
    }

    let targetTrackId = existing.trackId
    if (input.trackIndex !== undefined) {
      const byIndex = bundle.tracks.find(
        (track) => track.trackIndex === input.trackIndex,
      )
      if (byIndex) {
        targetTrackId = byIndex.id
      } else {
        const ensured = await ensureTrackForClipType(
          bundle.composition.id,
          nextSpec.kind,
          input.trackIndex,
        )
        targetTrackId = ensured.id
      }
    }

    await timelineRepo.upsertClipRow({
      compositionId: bundle.composition.id,
      trackId: targetTrackId,
      clipKey: existing.clipKey,
      name: input.name ?? existing.name,
      type: nextSpec.kind,
      startTime: input.startTime ?? existing.startTime,
      startAnchor:
        input.startAnchor !== undefined
          ? input.startAnchor
          : existing.startAnchor,
      durationSeconds: input.durationSeconds ?? existing.durationSeconds,
      zIndex: input.zIndex ?? existing.zIndex,
      parallaxDepth: input.parallaxDepth ?? existing.parallaxDepth,
      spec: nextSpec,
    })

    const compiled = await recompileAndValidateProject(projectId, {
      saveRevision: true,
      revisionLabel: `Patched clip ${existing.clipKey}`,
    })

    return {
      status: "patched" as const,
      clipKey: existing.clipKey,
      durationSeconds: compiled.bundle.composition.durationSeconds,
      currentRevision: compiled.bundle.composition.currentRevision,
      lintSummary: compiled.lintSummary,
      bundle: compiled.bundle,
    }
  })
}

export async function splitClip(projectId: string, input: SplitClipInput) {
  return withProjectMutationLock(projectId, async () => {
    const bundle = await loadBundle(projectId)
    const clip = bundle.clips.find((item) => item.clipKey === input.clipKey)
    if (!clip)
      throw new NotFound(`Clip "${input.clipKey}" not found on composition`)

    const clipEnd = clip.startTime + clip.durationSeconds
    if (input.splitTime <= clip.startTime || input.splitTime >= clipEnd) {
      throw new BadRequest(
        `splitTime (${input.splitTime}s) must be strictly between clip startTime (${clip.startTime}s) and endTime (${clipEnd}s)`,
      )
    }

    const leftDuration = Number((input.splitTime - clip.startTime).toFixed(3))
    const rightDuration = Number((clipEnd - input.splitTime).toFixed(3))
    const existingKeys = new Set(bundle.clips.map((item) => item.clipKey))
    const rightClipKey = generateRightClipKey(
      clip.clipKey,
      existingKeys,
      input.rightClipKey,
    )
    const rightClipName = input.rightClipName ?? `${clip.name} (Part 2)`
    const { leftSpec, rightSpec } = computeSplitSpecs(clip.spec, leftDuration)

    await timelineRepo.upsertClipRow({
      compositionId: bundle.composition.id,
      trackId: clip.trackId,
      clipKey: clip.clipKey,
      name: clip.name,
      type: clip.type,
      startTime: clip.startTime,
      startAnchor: clip.startAnchor,
      durationSeconds: leftDuration,
      zIndex: clip.zIndex,
      parallaxDepth: clip.parallaxDepth,
      spec: leftSpec,
    })

    await timelineRepo.upsertClipRow({
      compositionId: bundle.composition.id,
      trackId: clip.trackId,
      clipKey: rightClipKey,
      name: rightClipName,
      type: clip.type,
      startTime: Number(input.splitTime.toFixed(3)),
      startAnchor: null,
      durationSeconds: rightDuration,
      zIndex: clip.zIndex,
      parallaxDepth: clip.parallaxDepth,
      spec: rightSpec,
    })

    const compiled = await recompileAndValidateProject(projectId, {
      saveRevision: true,
      revisionLabel: `Split clip ${clip.clipKey} at ${input.splitTime}s`,
    })

    return {
      status: "split" as const,
      leftClip: {
        clipKey: clip.clipKey,
        startTime: clip.startTime,
        durationSeconds: leftDuration,
      },
      rightClip: {
        clipKey: rightClipKey,
        startTime: Number(input.splitTime.toFixed(3)),
        durationSeconds: rightDuration,
      },
      currentRevision: compiled.bundle.composition.currentRevision,
      lintSummary: compiled.lintSummary,
      bundle: compiled.bundle,
    }
  })
}

export async function rippleShiftTimeline(
  projectId: string,
  input: RippleShiftTimelineInput,
) {
  return withProjectMutationLock(projectId, async () => {
    const bundle = await loadBundle(projectId)
    if (input.deltaSeconds === 0) {
      return {
        status: "unchanged" as const,
        shiftedClipKeys: [] as string[],
        shiftedCount: 0,
        message: "No shift applied (deltaSeconds is 0).",
        durationSeconds: bundle.composition.durationSeconds,
        currentRevision: bundle.composition.currentRevision,
        lintSummary: bundle.composition.lintSummary,
        bundle,
      }
    }

    let targetTrackId: string | undefined
    if (input.trackIndex !== undefined) {
      const track = bundle.tracks.find(
        (item) => item.trackIndex === input.trackIndex,
      )
      if (!track) {
        throw new NotFound(
          `Track with trackIndex ${input.trackIndex} not found`,
        )
      }
      targetTrackId = track.id
    }

    const candidateClips = bundle.clips.filter(
      (clip) =>
        clip.startTime >= input.fromTime &&
        (targetTrackId === undefined || clip.trackId === targetTrackId),
    )

    for (const clip of candidateClips) {
      const nextStart = clip.startTime + input.deltaSeconds
      if (nextStart < 0) {
        throw new BadRequest(
          `Cannot shift clip "${clip.clipKey}" by ${input.deltaSeconds}s: new startTime (${nextStart.toFixed(2)}s) would be negative.`,
        )
      }
    }

    for (const clip of candidateClips) {
      const nextStart = Number(
        Math.max(0, clip.startTime + input.deltaSeconds).toFixed(3),
      )
      await timelineRepo.upsertClipRow({
        compositionId: bundle.composition.id,
        trackId: clip.trackId,
        clipKey: clip.clipKey,
        name: clip.name,
        type: clip.type,
        startTime: nextStart,
        startAnchor: clip.startAnchor,
        durationSeconds: clip.durationSeconds,
        zIndex: clip.zIndex,
        parallaxDepth: clip.parallaxDepth,
        spec: clip.spec,
      })
    }

    if (input.trackIndex === undefined) {
      const nextCameraRig =
        input.shiftCameraWaypoints && bundle.composition.cameraRig?.waypoints
          ? {
              ...bundle.composition.cameraRig,
              waypoints: bundle.composition.cameraRig.waypoints.map(
                (waypoint) =>
                  waypoint.time >= input.fromTime
                    ? {
                        ...waypoint,
                        time: Number(
                          Math.max(
                            0,
                            waypoint.time + input.deltaSeconds,
                          ).toFixed(3),
                        ),
                      }
                    : waypoint,
              ),
            }
          : undefined

      const nextTransitions =
        input.shiftTransitions && bundle.composition.transitions
          ? bundle.composition.transitions.map((transition) =>
              transition.time >= input.fromTime
                ? {
                    ...transition,
                    time: Number(
                      Math.max(0, transition.time + input.deltaSeconds).toFixed(
                        3,
                      ),
                    ),
                  }
                : transition,
            )
          : undefined

      if (nextCameraRig !== undefined || nextTransitions !== undefined) {
        await timelineRepo.updateCompositionRow(bundle.composition.id, {
          ...(nextCameraRig !== undefined ? { cameraRig: nextCameraRig } : {}),
          ...(nextTransitions !== undefined
            ? { transitions: nextTransitions }
            : {}),
        })
      }
    }

    const compiled = await recompileAndValidateProject(projectId, {
      saveRevision: true,
      revisionLabel: `Ripple shifted ${candidateClips.length} clip(s) from ${input.fromTime}s by ${input.deltaSeconds}s`,
    })

    return {
      status: "shifted" as const,
      shiftedClipKeys: candidateClips.map((clip) => clip.clipKey),
      shiftedCount: candidateClips.length,
      durationSeconds: compiled.bundle.composition.durationSeconds,
      currentRevision: compiled.bundle.composition.currentRevision,
      lintSummary: compiled.lintSummary,
      bundle: compiled.bundle,
    }
  })
}

export async function manageTracks(
  projectId: string,
  input: ManageTracksInput,
) {
  return withProjectMutationLock(projectId, async () => {
    const bundle = await loadBundle(projectId)
    const compositionId = bundle.composition.id
    const results: Array<Record<string, unknown>> = []

    for (const op of input.operations) {
      if (op.action === "add") {
        const currentTracks =
          await timelineRepo.listTracksByCompositionId(compositionId)
        const nextIndex =
          op.trackIndex ??
          (currentTracks.length > 0
            ? Math.max(...currentTracks.map((track) => track.trackIndex)) + 1
            : 1)
        const created = await timelineRepo.createTrackRow({
          compositionId,
          name: op.name,
          type: op.type,
          trackIndex: nextIndex,
          zIndex: op.zIndex,
          parallaxFactor: op.parallaxFactor,
          muted: op.muted,
          hidden: op.hidden,
          locked: op.locked,
        })
        results.push({
          action: "add",
          trackId: created.id,
          trackIndex: created.trackIndex,
          name: created.name,
        })
      } else if (op.action === "update") {
        const updated = await timelineRepo.updateTrackRow(
          compositionId,
          { trackId: op.trackId, trackIndex: op.trackIndex },
          op.patch,
        )
        if (!updated) {
          throw new NotFound(
            `Track not found for update (${op.trackId ?? `trackIndex=${op.trackIndex}`})`,
          )
        }
        results.push({
          action: "update",
          trackId: updated.id,
          trackIndex: updated.trackIndex,
          name: updated.name,
        })
      } else if (op.action === "delete") {
        const currentTracks =
          await timelineRepo.listTracksByCompositionId(compositionId)
        const target = currentTracks.find((track) =>
          op.trackId
            ? track.id === op.trackId
            : track.trackIndex === op.trackIndex,
        )
        if (!target) {
          throw new NotFound(
            `Track not found for delete (${op.trackId ?? `trackIndex=${op.trackIndex}`})`,
          )
        }
        if (target.type === "camera" && target.trackIndex === 0) {
          throw new BadRequest(
            "Cannot delete the primary 2D Stage Camera track (trackIndex 0).",
          )
        }
        await timelineRepo.deleteTrackRow(compositionId, { trackId: target.id })
        results.push({
          action: "delete",
          trackId: target.id,
          trackIndex: target.trackIndex,
        })
      }
    }

    const compiled = await recompileAndValidateProject(projectId, {
      saveRevision: true,
      revisionLabel: `Managed ${results.length} track operation(s)`,
    })

    return {
      status: "updated" as const,
      operations: results,
      tracks: compiled.bundle.tracks.map((track) => ({
        id: track.id,
        name: track.name,
        type: track.type,
        trackIndex: track.trackIndex,
        zIndex: track.zIndex,
        parallaxFactor: track.parallaxFactor,
        muted: track.muted,
        hidden: track.hidden,
        locked: track.locked,
      })),
      currentRevision: compiled.bundle.composition.currentRevision,
      lintSummary: compiled.lintSummary,
      bundle: compiled.bundle,
    }
  })
}

export async function batchTimelineOperations(
  projectId: string,
  input: BatchTimelineOperationsInput,
) {
  return withProjectMutationLock(projectId, async () => {
    const initialBundle = await loadBundle(projectId)
    const compositionId = initialBundle.composition.id
    const appliedOps: Array<Record<string, unknown>> = []

    await timelineRepo.withTimelineTransaction(async (tx) => {
      let compState = { ...initialBundle.composition }
      const tracksById = new Map<string, HfTrackRow>(
        initialBundle.tracks.map((track) => [track.id, { ...track }]),
      )
      const clipsByKey = new Map<string, HfClipRow>(
        initialBundle.clips.map((clip) => [clip.clipKey, { ...clip }]),
      )

      const findTrack = (identifier: {
        trackId?: string
        trackIndex?: number
      }) => {
        if (identifier.trackId) return tracksById.get(identifier.trackId)
        if (identifier.trackIndex !== undefined) {
          return Array.from(tracksById.values()).find(
            (track) => track.trackIndex === identifier.trackIndex,
          )
        }
        return undefined
      }

      const ensureTrackInTx = async (
        clipType: UpsertHfClipInput["spec"]["kind"],
        preferredTrackIndex?: number,
      ) => {
        const targetTrackType = trackTypeForClip(clipType)
        if (preferredTrackIndex !== undefined) {
          const byIndex = Array.from(tracksById.values()).find(
            (track) => track.trackIndex === preferredTrackIndex,
          )
          if (byIndex) return byIndex
        }
        const byType = Array.from(tracksById.values()).find(
          (track) => track.type === targetTrackType,
        )
        if (byType) return byType

        const allTracks = Array.from(tracksById.values())
        const nextTrackIndex =
          preferredTrackIndex ??
          (allTracks.length > 0
            ? Math.max(...allTracks.map((track) => track.trackIndex)) + 1
            : 1)
        const created = await timelineRepo.createTrackRow(
          {
            compositionId,
            name: `${targetTrackType} track`,
            type: targetTrackType,
            trackIndex: nextTrackIndex,
            zIndex: targetTrackType === "motion-graphic" ? 30 : 20,
            parallaxFactor: 1,
          },
          tx,
        )
        tracksById.set(created.id, created)
        return created
      }

      const upsertClipInTx = async (row: {
        trackId: string
        clipKey: string
        name: string
        type: HfClipRow["type"]
        startTime: number
        startAnchor: string | null
        durationSeconds: number
        zIndex: number
        parallaxDepth: number
        spec: HfClipSpec
      }) => {
        const saved = await timelineRepo.upsertClipRow(
          { compositionId, ...row },
          tx,
        )
        clipsByKey.set(saved.clipKey, saved)
        return saved
      }

      for (const op of input.operations) {
        switch (op.op) {
          case "update_composition": {
            const patch = op.patch
            const nextAspectRatio = patch.aspectRatio ?? compState.aspectRatio
            const dims = HF_ASPECT_RATIO_DIMENSIONS[nextAspectRatio]
            const dimensionsChanged =
              patch.aspectRatio !== undefined &&
              (dims.width !== compState.width ||
                dims.height !== compState.height)
            const scaleX = dimensionsChanged ? dims.width / compState.width : 1
            const scaleY = dimensionsChanged
              ? dims.height / compState.height
              : 1
            const mergedStyleTokens = patch.styleTokens
              ? { ...compState.styleTokens, ...patch.styleTokens }
              : compState.styleTokens
            const nextCameraRig =
              patch.cameraRig !== undefined
                ? patch.cameraRig
                : dimensionsChanged
                  ? rescaleCameraRigForDimensions(
                      compState.cameraRig,
                      scaleX,
                      scaleY,
                    )
                  : compState.cameraRig
            const nextVariableValues = patch.variableValues
              ? { ...compState.variableValues, ...patch.variableValues }
              : compState.variableValues

            const updatedComp = await timelineRepo.updateCompositionRow(
              compositionId,
              {
                ...(patch.aspectRatio !== undefined
                  ? {
                      aspectRatio: nextAspectRatio,
                      width: dims.width,
                      height: dims.height,
                    }
                  : {}),
                ...(patch.durationSeconds !== undefined
                  ? { durationSeconds: patch.durationSeconds }
                  : {}),
                ...(patch.fps !== undefined ? { fps: patch.fps } : {}),
                ...(patch.backgroundColor !== undefined
                  ? { backgroundColor: patch.backgroundColor }
                  : {}),
                ...(patch.motionBlur !== undefined
                  ? { motionBlur: patch.motionBlur }
                  : {}),
                styleTokens: mergedStyleTokens,
                cameraRig: nextCameraRig,
                ...(patch.transitions !== undefined
                  ? { transitions: patch.transitions }
                  : {}),
                ...(patch.variables !== undefined
                  ? { variables: patch.variables }
                  : {}),
                variableValues: nextVariableValues,
              },
              tx,
            )
            if (!updatedComp)
              throw new Error("Failed to update composition in batch")
            compState = updatedComp

            if (dimensionsChanged && clipsByKey.size > 0) {
              for (const clip of clipsByKey.values()) {
                const rescaledSpec = rescaleClipSpecForDimensions(
                  clip.spec,
                  scaleX,
                  scaleY,
                )
                if (rescaledSpec !== clip.spec) {
                  await upsertClipInTx({
                    trackId: clip.trackId,
                    clipKey: clip.clipKey,
                    name: clip.name,
                    type: clip.type,
                    startTime: clip.startTime,
                    startAnchor: clip.startAnchor,
                    durationSeconds: clip.durationSeconds,
                    zIndex: clip.zIndex,
                    parallaxDepth: clip.parallaxDepth,
                    spec: rescaledSpec,
                  })
                }
              }
            }
            appliedOps.push({ op: "update_composition" })
            break
          }
          case "add_track": {
            const allTracks = Array.from(tracksById.values())
            const nextIndex =
              op.data.trackIndex ??
              (allTracks.length > 0
                ? Math.max(...allTracks.map((track) => track.trackIndex)) + 1
                : 1)
            const created = await timelineRepo.createTrackRow(
              {
                compositionId,
                name: op.data.name,
                type: op.data.type,
                trackIndex: nextIndex,
                zIndex: op.data.zIndex,
                parallaxFactor: op.data.parallaxFactor,
                muted: op.data.muted,
                hidden: op.data.hidden,
                locked: op.data.locked,
              },
              tx,
            )
            tracksById.set(created.id, created)
            appliedOps.push({
              op: "add_track",
              trackId: created.id,
              trackIndex: created.trackIndex,
            })
            break
          }
          case "update_track": {
            const target = findTrack({
              trackId: op.trackId,
              trackIndex: op.trackIndex,
            })
            if (!target) {
              throw new NotFound(
                `Track not found in batch update_track (${op.trackId ?? `trackIndex=${op.trackIndex}`})`,
              )
            }
            const updated = await timelineRepo.updateTrackRow(
              compositionId,
              { trackId: target.id },
              op.patch,
              tx,
            )
            if (!updated)
              throw new Error(`Failed to update track ${target.id} in batch`)
            tracksById.set(updated.id, updated)
            appliedOps.push({
              op: "update_track",
              trackId: updated.id,
              trackIndex: updated.trackIndex,
            })
            break
          }
          case "remove_track": {
            const target = findTrack({
              trackId: op.trackId,
              trackIndex: op.trackIndex,
            })
            if (!target) {
              throw new NotFound(
                `Track not found in batch remove_track (${op.trackId ?? `trackIndex=${op.trackIndex}`})`,
              )
            }
            if (target.type === "camera" && target.trackIndex === 0) {
              throw new BadRequest(
                "Cannot remove primary 2D Stage Camera track (trackIndex 0) in batch",
              )
            }
            await timelineRepo.deleteTrackRow(
              compositionId,
              { trackId: target.id },
              tx,
            )
            tracksById.delete(target.id)
            for (const [key, clip] of clipsByKey.entries()) {
              if (clip.trackId === target.id) clipsByKey.delete(key)
            }
            appliedOps.push({ op: "remove_track", trackId: target.id })
            break
          }
          case "upsert_clip": {
            const clipInput = op.clip
            const track = await ensureTrackInTx(
              clipInput.spec.kind,
              clipInput.trackIndex,
            )
            await upsertClipInTx({
              trackId: track.id,
              clipKey: clipInput.clipKey,
              name: clipInput.name,
              type: clipInput.spec.kind,
              startTime: clipInput.startTime,
              startAnchor: clipInput.startAnchor ?? null,
              durationSeconds: clipInput.durationSeconds,
              zIndex: clipInput.zIndex,
              parallaxDepth: clipInput.parallaxDepth,
              spec: clipInput.spec,
            })
            appliedOps.push({ op: "upsert_clip", clipKey: clipInput.clipKey })
            break
          }
          case "patch_clip": {
            const existing = clipsByKey.get(op.clipKey)
            if (!existing) {
              throw new NotFound(
                `Clip "${op.clipKey}" not found in batch patch_clip`,
              )
            }
            let nextSpec: HfClipSpec = existing.spec
            if (op.patch.specPatch) {
              const merged = deepMergeRecord(
                existing.spec as unknown as Record<string, unknown>,
                op.patch.specPatch,
              )
              const parsed = hfClipSpecSchema.safeParse(merged)
              if (!parsed.success) {
                throw new BadRequest(
                  `Invalid specPatch for clip "${op.clipKey}" in batch: ${parsed.error.message}`,
                )
              }
              nextSpec = parsed.data
            }
            let targetTrackId = existing.trackId
            if (op.patch.trackIndex !== undefined) {
              const track = await ensureTrackInTx(
                nextSpec.kind,
                op.patch.trackIndex,
              )
              targetTrackId = track.id
            }
            await upsertClipInTx({
              trackId: targetTrackId,
              clipKey: existing.clipKey,
              name: op.patch.name ?? existing.name,
              type: nextSpec.kind,
              startTime: op.patch.startTime ?? existing.startTime,
              startAnchor:
                op.patch.startAnchor !== undefined
                  ? op.patch.startAnchor
                  : existing.startAnchor,
              durationSeconds:
                op.patch.durationSeconds ?? existing.durationSeconds,
              zIndex: op.patch.zIndex ?? existing.zIndex,
              parallaxDepth: op.patch.parallaxDepth ?? existing.parallaxDepth,
              spec: nextSpec,
            })
            appliedOps.push({ op: "patch_clip", clipKey: existing.clipKey })
            break
          }
          case "remove_clip": {
            if (!clipsByKey.has(op.clipKey)) {
              throw new NotFound(
                `Clip "${op.clipKey}" not found in batch remove_clip`,
              )
            }
            await timelineRepo.deleteClipsByKeys(
              compositionId,
              [op.clipKey],
              tx,
            )
            clipsByKey.delete(op.clipKey)
            appliedOps.push({ op: "remove_clip", clipKey: op.clipKey })
            break
          }
          case "split_clip": {
            const existing = clipsByKey.get(op.clipKey)
            if (!existing) {
              throw new NotFound(
                `Clip "${op.clipKey}" not found in batch split_clip`,
              )
            }
            const clipEnd = existing.startTime + existing.durationSeconds
            if (op.splitTime <= existing.startTime || op.splitTime >= clipEnd) {
              throw new BadRequest(
                `splitTime (${op.splitTime}s) for clip "${op.clipKey}" must be strictly between ${existing.startTime}s and ${clipEnd}s`,
              )
            }
            const leftDuration = Number(
              (op.splitTime - existing.startTime).toFixed(3),
            )
            const rightDuration = Number((clipEnd - op.splitTime).toFixed(3))
            const rightClipKey = generateRightClipKey(
              existing.clipKey,
              new Set(clipsByKey.keys()),
              op.rightClipKey,
            )
            const { leftSpec, rightSpec } = computeSplitSpecs(
              existing.spec,
              leftDuration,
            )
            await upsertClipInTx({
              trackId: existing.trackId,
              clipKey: existing.clipKey,
              name: existing.name,
              type: existing.type,
              startTime: existing.startTime,
              startAnchor: existing.startAnchor,
              durationSeconds: leftDuration,
              zIndex: existing.zIndex,
              parallaxDepth: existing.parallaxDepth,
              spec: leftSpec,
            })
            await upsertClipInTx({
              trackId: existing.trackId,
              clipKey: rightClipKey,
              name: op.rightClipName ?? `${existing.name} (Part 2)`,
              type: existing.type,
              startTime: Number(op.splitTime.toFixed(3)),
              startAnchor: null,
              durationSeconds: rightDuration,
              zIndex: existing.zIndex,
              parallaxDepth: existing.parallaxDepth,
              spec: rightSpec,
            })
            appliedOps.push({
              op: "split_clip",
              leftClipKey: existing.clipKey,
              rightClipKey,
            })
            break
          }
          case "ripple_shift": {
            if (op.deltaSeconds !== 0) {
              let filterTrackId: string | undefined
              if (op.trackIndex !== undefined) {
                const track = findTrack({ trackIndex: op.trackIndex })
                if (!track) {
                  throw new NotFound(
                    `Track index ${op.trackIndex} not found in batch ripple_shift`,
                  )
                }
                filterTrackId = track.id
              }
              const shifting = Array.from(clipsByKey.values()).filter(
                (clip) =>
                  clip.startTime >= op.fromTime &&
                  (filterTrackId === undefined ||
                    clip.trackId === filterTrackId),
              )
              for (const clip of shifting) {
                if (clip.startTime + op.deltaSeconds < 0) {
                  throw new BadRequest(
                    `Cannot ripple shift clip "${clip.clipKey}" by ${op.deltaSeconds}s: startTime would become negative`,
                  )
                }
              }
              for (const clip of shifting) {
                await upsertClipInTx({
                  trackId: clip.trackId,
                  clipKey: clip.clipKey,
                  name: clip.name,
                  type: clip.type,
                  startTime: Number(
                    Math.max(0, clip.startTime + op.deltaSeconds).toFixed(3),
                  ),
                  startAnchor: clip.startAnchor,
                  durationSeconds: clip.durationSeconds,
                  zIndex: clip.zIndex,
                  parallaxDepth: clip.parallaxDepth,
                  spec: clip.spec,
                })
              }
              if (op.trackIndex === undefined) {
                const nextRig =
                  op.shiftCameraWaypoints && compState.cameraRig?.waypoints
                    ? {
                        ...compState.cameraRig,
                        waypoints: compState.cameraRig.waypoints.map(
                          (waypoint) =>
                            waypoint.time >= op.fromTime
                              ? {
                                  ...waypoint,
                                  time: Number(
                                    Math.max(
                                      0,
                                      waypoint.time + op.deltaSeconds,
                                    ).toFixed(3),
                                  ),
                                }
                              : waypoint,
                        ),
                      }
                    : compState.cameraRig
                const nextTrans =
                  op.shiftTransitions && compState.transitions
                    ? compState.transitions.map((transition) =>
                        transition.time >= op.fromTime
                          ? {
                              ...transition,
                              time: Number(
                                Math.max(
                                  0,
                                  transition.time + op.deltaSeconds,
                                ).toFixed(3),
                              ),
                            }
                          : transition,
                      )
                    : compState.transitions
                const updatedComp = await timelineRepo.updateCompositionRow(
                  compositionId,
                  { cameraRig: nextRig, transitions: nextTrans },
                  tx,
                )
                if (updatedComp) compState = updatedComp
              }
            }
            appliedOps.push({ op: "ripple_shift", fromTime: op.fromTime })
            break
          }
        }
      }
    })

    const compiled = await recompileAndValidateProject(projectId, {
      saveRevision: true,
      revisionLabel:
        input.revisionLabel ??
        `Batch timeline update (${appliedOps.length} ops)`,
    })

    return {
      status: "batch_compiled" as const,
      appliedOperations: appliedOps,
      totalClips: compiled.bundle.clips.length,
      totalTracks: compiled.bundle.tracks.length,
      durationSeconds: compiled.bundle.composition.durationSeconds,
      currentRevision: compiled.bundle.composition.currentRevision,
      lintSummary: compiled.lintSummary,
      bundle: compiled.bundle,
    }
  })
}

export {
  computeSplitSpecs,
  deepMergeRecord,
  generateRightClipKey,
  rescaleCameraRigForDimensions,
  rescaleClipSpecForDimensions,
}
