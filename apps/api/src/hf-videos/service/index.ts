import {
  compileCompositionToHtml,
  validateCompiledHyperframeHtml,
} from "../compiler"
import {
  createProjectWithDefaultTracks,
  deleteClipsByKeys,
  ensureTrackForClipType,
  getProjectBundle,
  insertRevisionRow,
  listProjects,
  updateProjectRow,
  upsertClipRow,
  type HfProjectBundle,
} from "../repo"
import {
  HF_ASPECT_RATIO_DIMENSIONS,
  hfStyleTokensSchema,
  type CreateHfProjectInput,
  type HfLintSummary,
  type UpdateHfProjectInput,
  type UpsertHfClipInput,
} from "../schemas"

const projectMutationLocks = new Map<string, Promise<unknown>>()

async function withProjectMutationLock<T>(
  projectId: string,
  fn: () => Promise<T>,
): Promise<T> {
  const prev = projectMutationLocks.get(projectId) ?? Promise.resolve()
  const next = prev.catch(() => undefined).then(fn)
  projectMutationLocks.set(projectId, next)
  try {
    return await next
  } finally {
    if (projectMutationLocks.get(projectId) === next) {
      projectMutationLocks.delete(projectId)
    }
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
  const bundle = await getProjectBundle(projectId)
  if (!bundle) {
    throw new Error(`Project not found: ${projectId}`)
  }

  const { project, tracks, clips } = bundle
  const trackIndexById = new Map(tracks.map((t) => [t.id, t.trackIndex]))

  const maxClipEnd =
    clips.length > 0
      ? Math.max(...clips.map((c) => c.startTime + c.durationSeconds))
      : 0
  const effectiveDuration = Math.max(project.durationSeconds, maxClipEnd, 1)

  const compiledHtml = compileCompositionToHtml({
    projectId: project.id,
    title: project.title,
    width: project.width,
    height: project.height,
    fps: project.fps,
    durationSeconds: effectiveDuration,
    backgroundColor: project.backgroundColor,
    motionBlur: project.motionBlur,
    styleTokens: project.styleTokens,
    cameraRig: project.cameraRig,
    transitions: project.transitions,
    variables: project.variables,
    variableValues: project.variableValues,
    clips: clips.map((c) => ({
      id: c.id,
      clipKey: c.clipKey,
      name: c.name,
      type: c.type,
      startTime: c.startTime,
      startAnchor: c.startAnchor,
      durationSeconds: c.durationSeconds,
      zIndex: c.zIndex,
      parallaxDepth: c.parallaxDepth,
      trackIndex: trackIndexById.get(c.trackId) ?? 1,
      spec: c.spec,
    })),
  })

  const lintSummary = await validateCompiledHyperframeHtml(compiledHtml)
  const nextRevision = options?.saveRevision
    ? project.currentRevision + 1
    : project.currentRevision

  await updateProjectRow(project.id, {
    durationSeconds: effectiveDuration,
    compiledHtml,
    lintSummary,
    currentRevision: nextRevision,
    status: lintSummary.ok ? "ready" : "draft",
  })

  if (options?.saveRevision) {
    await insertRevisionRow({
      projectId: project.id,
      revisionNumber: nextRevision,
      label: options.revisionLabel ?? "Timeline update",
      specSnapshot: {
        aspectRatio: project.aspectRatio,
        width: project.width,
        height: project.height,
        fps: project.fps,
        durationSeconds: effectiveDuration,
        backgroundColor: project.backgroundColor,
        motionBlur: project.motionBlur,
        styleTokens: project.styleTokens,
        cameraRig: project.cameraRig,
        transitions: project.transitions,
        variables: project.variables,
        variableValues: project.variableValues,
        tracks: tracks.map((t) => ({
          id: t.id,
          name: t.name,
          type: t.type,
          trackIndex: t.trackIndex,
          zIndex: t.zIndex,
          parallaxFactor: t.parallaxFactor,
          muted: t.muted,
          hidden: t.hidden,
          locked: t.locked,
        })),
        clips: clips.map((c) => ({
          id: c.id,
          trackId: c.trackId,
          clipKey: c.clipKey,
          name: c.name,
          type: c.type,
          startTime: c.startTime,
          startAnchor: c.startAnchor,
          durationSeconds: c.durationSeconds,
          zIndex: c.zIndex,
          parallaxDepth: c.parallaxDepth,
          spec: c.spec,
        })),
      },
      compiledHtml,
      lintSummary,
    })
  }

  const refreshed = await getProjectBundle(projectId)
  if (!refreshed) {
    throw new Error(`Project disappeared after compile: ${projectId}`)
  }

  return {
    bundle: refreshed,
    compiledHtml,
    lintSummary,
  }
}

export async function createProjectService(
  input: CreateHfProjectInput,
): Promise<HfProjectBundle> {
  const dims = HF_ASPECT_RATIO_DIMENSIONS[input.aspectRatio]
  const styleTokens = hfStyleTokensSchema.parse({
    backgroundColor: input.backgroundColor,
  })
  const cameraRig = {
    enabled: true,
    waypoints: [],
  }

  const initialHtml = compileCompositionToHtml({
    projectId: "init",
    title: input.title,
    width: dims.width,
    height: dims.height,
    fps: input.fps,
    durationSeconds: input.durationSeconds,
    backgroundColor: input.backgroundColor,
    motionBlur: false,
    styleTokens,
    cameraRig,
    transitions: [],
    variables: [],
    variableValues: {},
    clips: [],
  })

  const lintSummary = await validateCompiledHyperframeHtml(initialHtml)

  const created = await createProjectWithDefaultTracks({
    title: input.title,
    description: input.description,
    aspectRatio: input.aspectRatio,
    width: dims.width,
    height: dims.height,
    fps: input.fps,
    durationSeconds: input.durationSeconds,
    backgroundColor: input.backgroundColor,
    styleTokens,
    cameraRig,
    compiledHtml: initialHtml,
    lintSummary,
  })

  return created
}

export async function updateProjectSettingsService(
  projectId: string,
  input: UpdateHfProjectInput,
): Promise<{
  bundle: HfProjectBundle
  lintSummary: HfLintSummary
}> {
  return withProjectMutationLock(projectId, async () => {
    const existing = await getProjectBundle(projectId)
    if (!existing) {
      throw new Error(`Project not found: ${projectId}`)
    }

    const nextAspectRatio = input.aspectRatio ?? existing.project.aspectRatio
    const dims = HF_ASPECT_RATIO_DIMENSIONS[nextAspectRatio]
    const mergedStyleTokens = input.styleTokens
      ? { ...existing.project.styleTokens, ...input.styleTokens }
      : existing.project.styleTokens

    await updateProjectRow(projectId, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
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
      ...(input.cameraRig !== undefined ? { cameraRig: input.cameraRig } : {}),
      ...(input.transitions !== undefined
        ? { transitions: input.transitions }
        : {}),
      ...(input.variables !== undefined ? { variables: input.variables } : {}),
      ...(input.variableValues !== undefined
        ? {
            variableValues: {
              ...existing.project.variableValues,
              ...input.variableValues,
            },
          }
        : {}),
    })

    const { bundle, lintSummary } = await recompileAndValidateProject(
      projectId,
      {
        saveRevision: true,
        revisionLabel: "Updated project settings",
      },
    )

    return { bundle, lintSummary }
  })
}

export async function upsertClipsService(
  projectId: string,
  clips: UpsertHfClipInput[],
): Promise<{
  bundle: HfProjectBundle
  lintSummary: HfLintSummary
}> {
  return withProjectMutationLock(projectId, async () => {
    for (const clip of clips) {
      const clipType = clip.spec.kind
      const track = await ensureTrackForClipType(
        projectId,
        clipType,
        clip.trackIndex,
      )
      await upsertClipRow({
        projectId,
        trackId: track.id,
        clipKey: clip.clipKey,
        name: clip.name,
        type: clipType,
        startTime: clip.startTime,
        startAnchor: clip.startAnchor ?? null,
        durationSeconds: clip.durationSeconds,
        zIndex: clip.zIndex,
        parallaxDepth: clip.parallaxDepth,
        spec: clip.spec,
      })
    }

    const { bundle, lintSummary } = await recompileAndValidateProject(
      projectId,
      {
        saveRevision: true,
        revisionLabel: `Upserted ${clips.length} clip(s)`,
      },
    )

    return { bundle, lintSummary }
  })
}

export async function deleteClipsService(
  projectId: string,
  clipKeys: string[],
): Promise<{
  deletedCount: number
  bundle: HfProjectBundle
  lintSummary: HfLintSummary
}> {
  return withProjectMutationLock(projectId, async () => {
    const deletedCount = await deleteClipsByKeys(projectId, clipKeys)
    const { bundle, lintSummary } = await recompileAndValidateProject(
      projectId,
      {
        saveRevision: true,
        revisionLabel: `Deleted ${deletedCount} clip(s)`,
      },
    )
    return { deletedCount, bundle, lintSummary }
  })
}

export { listProjects, getProjectBundle }
