import { NonRetriableError } from "inngest"
import { getProjectAsset } from "../../assets/repository"
import {
  requireFile,
  runContainerJob,
  withMediaErrors,
  type StepTools,
} from "../container-job"
import { getStoredAudioMap, type AudioSource } from "../measure-audio"
import {
  MAX_ANALYSIS_SECONDS,
  STYLE_ANALYZER_VERSION,
  type MediaProbe,
  type StyleBlueprintEventData,
  type StyleMeasurements,
  type VideoRangeMeasurements,
} from "../model"
import {
  completeMediaJob,
  getMediaJob,
  saveStyleBlueprint,
  setMediaJobStage,
} from "../repository"
import { getStoredTranscript, transcribeAudio } from "../transcript"
import { probeMedia, readJobFile } from "../worker-client"
import { assembleBlueprint } from "./assemble"
import { describeOverview, describePart } from "./describe"
import type { OverviewDraft, PartDraft } from "./drafts"
import {
  groupLines,
  mergePalette,
  mergeRangeShots,
  splitRanges,
  type NumberedLine,
  type NumberedShot,
} from "./measure"
import { findBlueprintProblems } from "./validate"

const MAX_SHEETS = 24
const SINGLE_CLIP_SECONDS = 120

type HostedFile = { url: string }
type RangeFile = { resultUrl: string; files: Record<string, HostedFile> }

function pickEvenly<T>(items: T[], limit: number): T[] {
  if (items.length <= limit) return items
  return Array.from(
    { length: limit },
    (_, index) => items[Math.floor((index * items.length) / limit)]!,
  )
}

/** Reads measurements back from storage; steps only pass their addresses. */
async function loadMeasured(source: AudioSource, ranges: RangeFile[]) {
  const [measured, audio, transcript] = await Promise.all([
    Promise.all(
      ranges.map(async (range) => {
        const result = await readJobFile<VideoRangeMeasurements>(
          range.resultUrl,
        )
        const host = (name: string) => {
          const file = range.files[name]
          if (!file) throw new NonRetriableError(`Analysis is missing ${name}`)
          return file.url
        }
        return {
          ...result,
          clips: result.clips.map((clip) => ({
            ...clip,
            url: host(clip.file),
          })),
          sheets: result.sheets.map((sheet) => ({
            ...sheet,
            url: host(sheet.file),
          })),
        }
      }),
    ),
    getStoredAudioMap(source.projectId, source.url),
    getStoredTranscript(source.projectId, source.url),
  ])
  measured.sort((a, b) => a.start - b.start)
  return {
    audio,
    transcript,
    shots: mergeRangeShots(measured),
    lines: groupLines(transcript?.words ?? []),
    fades: measured.flatMap((range) => range.fades),
    clips: measured.flatMap((range) => range.clips),
    sheets: measured.flatMap((range) => range.sheets),
  }
}

/** Each shot and line belongs to the one clip that holds its midpoint. */
export function within<T extends { start: number; end: number }>(
  items: readonly T[],
  clip: { start: number; end: number },
): T[] {
  return items.filter((item) => {
    const middle = (item.start + item.end) / 2
    return middle >= clip.start && middle < clip.end
  })
}

export async function analyzeStyle(
  step: StepTools,
  data: StyleBlueprintEventData,
): Promise<{ blueprintId: string }> {
  const { jobId, projectId, organizationId, userId } = data
  const payer = { organizationId, userId }
  const scope = { ...payer, metadata: { hfProjectId: projectId } }
  const stage = (name: string) => setMediaJobStage(jobId, name)

  const { source, probe } = (await step.run("probe", () =>
    withMediaErrors(async () => {
      const job = await getMediaJob(projectId, jobId)
      const asset = job?.assetId
        ? await getProjectAsset(projectId, job.assetId)
        : null
      if (!asset) throw new NonRetriableError("The video no longer exists")
      await stage("Reading the video")
      const info = await probeMedia(projectId, asset.url)
      if (!info.hasVideo) {
        throw new NonRetriableError("The file has no video track")
      }
      if (info.duration > MAX_ANALYSIS_SECONDS) {
        throw new NonRetriableError("Videos can be up to 20 minutes long")
      }
      return {
        source: { projectId, assetId: asset.id, url: asset.url },
        probe: info,
      }
    }),
  )) as { source: AudioSource; probe: MediaProbe }

  await step.run("stage-measure", () => stage("Measuring cuts and sound"))
  const [ranges] = await Promise.all([
    Promise.all(
      splitRanges(probe.duration).map(
        async (range, index): Promise<RangeFile> => {
          const files = await runContainerJob(step, `range-${index}`, {
            projectId,
            id: `style-${jobId}-${index}`,
            kind: "video-range",
            url: source.url,
            ...range,
          })
          return { resultUrl: requireFile(files, "result.json"), files }
        },
      ),
    ),
    probe.hasAudio ? transcribeAudio(step, source, payer) : Promise.resolve(),
  ])

  const overview = (await step.run("overview", async () => {
    await stage("Understanding the style")
    const measured = await loadMeasured(source, ranges)
    return withMediaErrors(() =>
      describeOverview(
        {
          sheets: pickEvenly(measured.sheets, MAX_SHEETS),
          shots: measured.shots,
          lines: measured.lines,
          duration: probe.duration,
          clipUrl:
            probe.duration <= SINGLE_CLIP_SECONDS
              ? (measured.clips[0]?.url ?? null)
              : null,
        },
        scope,
      ),
    )
  })) as OverviewDraft

  const clips = (await step.run("list-clips", async () => {
    await stage("Describing each shot")
    const measured = await loadMeasured(source, ranges)
    return measured.clips.map(({ url, start, end }) => ({ url, start, end }))
  })) as Array<{ url: string; start: number; end: number }>

  const parts = (await Promise.all(
    clips.map((clip, index) =>
      step.run(`describe-${index}`, async (): Promise<PartDraft> => {
        const measured = await loadMeasured(source, ranges)
        const shots: NumberedShot[] = within(measured.shots, clip)
        const lines: NumberedLine[] = within(measured.lines, clip)
        if (shots.length === 0 && lines.length === 0) {
          return { shots: [], lines: [] }
        }
        return withMediaErrors(() =>
          describePart({ clip, shots, lines, overview }, scope),
        )
      }),
    ),
  )) as PartDraft[]

  return (await step.run("save", async () => {
    const { audio, transcript, shots, lines, fades } = await loadMeasured(
      source,
      ranges,
    )
    const measurements: StyleMeasurements = {
      duration: probe.duration,
      shots: shots.map(({ id: _id, ...shot }) => shot),
      palette: mergePalette(shots),
      beats: audio?.beats ?? [],
      downbeats: audio?.downbeats ?? [],
      bpm: audio?.bpm ?? null,
      meter: audio?.meter ?? null,
      loudness: audio?.loudness ?? null,
    }
    const blueprint = assembleBlueprint({
      id: source.assetId.slice(0, 8),
      url: source.url,
      probe,
      shots,
      lines,
      fades,
      measurements,
      audio,
      transcript,
      overview,
      parts,
    })
    const problems = findBlueprintProblems(blueprint)
    if (problems.length > 0) {
      throw new NonRetriableError(
        `The blueprint does not fit its schema: ${problems.slice(0, 5).join("; ")}`,
      )
    }
    const row = await saveStyleBlueprint({
      projectId,
      assetId: source.assetId,
      blueprint,
      measurements,
      analyzerVersion: STYLE_ANALYZER_VERSION,
    })
    await completeMediaJob(jobId, {
      type: "style_blueprint",
      blueprintId: row.id,
    })
    return { blueprintId: row.id }
  })) as { blueprintId: string }
}
