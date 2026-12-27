import { db } from "@/db"
import { hfAssets } from "@/db/schema"
import type {
  HfDocumentRow,
  HfDocumentType,
} from "@/hf-videos/features/documents/model"
import { listProjectDocumentRows } from "@/hf-videos/features/documents/repository"
import type { HfProjectRow } from "@/hf-videos/features/projects/model"
import * as projectsRepo from "@/hf-videos/features/projects/repository"
import { buildHfProjectBriefContent } from "@/hf-videos/features/projects/service"
import type { HfReferenceSummary } from "@/hf-videos/features/references/model"
import { listProjectReferences } from "@/hf-videos/features/references/repository"
import type { HfAssetRow } from "@/hf-videos/features/requests/model"
import type {
  HfClipRow,
  HfCompositionRow,
  HfTrackRow,
} from "@/hf-videos/features/timeline/model"
import * as timelineService from "@/hf-videos/features/timeline/service"
import { desc, eq } from "drizzle-orm"

export interface ProjectContextSnapshot {
  project: HfProjectRow
  composition: HfCompositionRow
  tracks: HfTrackRow[]
  clips: HfClipRow[]
  documents: Partial<Record<HfDocumentType, HfDocumentRow>>
  assets: HfAssetRow[]
  references: HfReferenceSummary[]
}

export type SnapshotLoaderFn = (
  projectId: string,
) => Promise<ProjectContextSnapshot>

export async function loadProjectContextSnapshot(
  projectId: string,
): Promise<ProjectContextSnapshot> {
  const [project, composition, docRows, assets, references] = await Promise.all(
    [
      projectsRepo.getProjectById(projectId),
      timelineService.getCompositionByProjectId(projectId),
      listProjectDocumentRows(projectId),
      db
        .select()
        .from(hfAssets)
        .where(eq(hfAssets.projectId, projectId))
        .orderBy(desc(hfAssets.createdAt))
        .limit(80),
      listProjectReferences(projectId),
    ],
  )

  if (!project || !composition) {
    throw new Error(`Video project ${projectId} not found`)
  }

  const [tracks, clips] = await Promise.all([
    timelineService.listTracks(composition.id),
    timelineService.listClips(composition.id),
  ])

  const documents: Partial<Record<HfDocumentType, HfDocumentRow>> = {}
  for (const doc of docRows) {
    documents[doc.type as HfDocumentType] = doc
  }

  return {
    project,
    composition,
    tracks,
    clips,
    documents,
    assets,
    references,
  }
}

export function truncateSection(text: string, maxChars = 6000): string {
  const trimmed = text.trim()
  if (!trimmed) return "(none)"
  if (trimmed.length <= maxChars) return trimmed
  return `${trimmed.slice(0, maxChars)}\n\n...[truncated ${trimmed.length - maxChars} chars; call readDocument for full text]`
}

export function resolveBriefText(snapshot: ProjectContextSnapshot): string {
  const docContent = snapshot.documents.brief?.content?.trim()
  if (docContent) return truncateSection(docContent, 4000)
  const fallback = buildHfProjectBriefContent(snapshot.project.brief ?? {})
  return fallback.trim() || "(no brief yet)"
}

export function formatAssetDigest(assets: HfAssetRow[], maxItems = 30): string {
  if (assets.length === 0)
    return "(no project assets uploaded or generated yet)"
  const lines = assets.slice(0, maxItems).map((asset) => {
    const dur =
      asset.metadata &&
      "duration" in asset.metadata &&
      typeof asset.metadata.duration === "number"
        ? ` ${asset.metadata.duration.toFixed(1)}s`
        : ""
    const summary = asset.aiAnalysisMetadata?.summary
      ? ` — ${asset.aiAnalysisMetadata.summary.slice(0, 120)}`
      : ""
    return `- \`${asset.id}\` [${asset.type}/${asset.usage}/${asset.source}${dur}] "${asset.name}" url=${asset.url}${summary}`
  })
  if (assets.length > maxItems) {
    lines.push(`- ...and ${assets.length - maxItems} more (use searchAssets)`)
  }
  return lines.join("\n")
}

export function formatReferencesDigest(
  references: HfReferenceSummary[],
  filterTypes?: readonly string[],
): string {
  const filtered = filterTypes
    ? references.filter((r) => filterTypes.includes(r.type))
    : references
  if (filtered.length === 0) return "(no references configured)"
  return filtered
    .map((ref) => {
      const desc = ref.description ? ` — ${ref.description.slice(0, 140)}` : ""
      return `- \`${ref.slug}\` (${ref.type}) "${ref.name}"${desc}`
    })
    .join("\n")
}

export function formatTimelineDigest(
  snapshot: ProjectContextSnapshot,
  clipFilter?: readonly string[],
): string {
  const { composition, tracks, clips } = snapshot
  const header = `Composition: ${composition.aspectRatio} (${composition.width}x${composition.height}), duration=${composition.durationSeconds}s, fps=${composition.fps}, bg=${composition.backgroundColor}`
  const trackMap = new Map(tracks.map((t) => [t.id, t]))
  const trackLines = tracks.map(
    (t) => `- Track ${t.trackIndex} [${t.type}] "${t.name}" (z=${t.zIndex})`,
  )

  const targetClips =
    clipFilter && clipFilter.length > 0
      ? clips.filter((c) => clipFilter.includes(c.clipKey))
      : clips

  const clipLines =
    targetClips.length === 0
      ? ["- (no clips on timeline)"]
      : targetClips.slice(0, 50).map((clip) => {
          const track = trackMap.get(clip.trackId)
          const end = (clip.startTime + clip.durationSeconds).toFixed(2)
          return `- \`${clip.clipKey}\` [${clip.type}] "${clip.name}" ${clip.startTime.toFixed(2)}s..${end}s on track ${track?.trackIndex ?? "?"}`
        })

  return [header, "Tracks:", ...trackLines, "Clips:", ...clipLines].join("\n")
}

export function formatLintResults(composition: HfCompositionRow): string {
  const lint = composition.lintSummary as
    | {
        valid?: boolean
        ok?: boolean
        errorCount?: number
        warningCount?: number
        issues?: Array<{ severity?: string; code?: string; message?: string }>
        findings?: Array<{ severity?: string; code?: string; message?: string }>
      }
    | null
    | undefined

  if (!lint) return "(no compiler/lint summary recorded yet)"
  const issues = Array.isArray(lint.issues)
    ? lint.issues
    : Array.isArray(lint.findings)
      ? lint.findings
      : []
  if (issues.length === 0) {
    return `Valid=${String(lint.valid ?? lint.ok ?? true)} (0 issues)`
  }
  return issues
    .slice(0, 25)
    .map(
      (issue) =>
        `- [${issue.severity ?? "info"}${issue.code ? `:${issue.code}` : ""}] ${issue.message ?? ""}`,
    )
    .join("\n")
}
