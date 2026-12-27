import type { VersionHistoryGroup, VersionKind } from "@sohizi/ui-v2"
import type { HfDocumentVersionSummary } from "@/shared/api"

const DAY_MS = 24 * 60 * 60 * 1000

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export function formatVersionTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
}

export function formatVersionDay(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const daysAgo = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS)
  if (daysAgo === 0) return "Today"
  if (daysAgo === 1) return "Yesterday"
  return date.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  })
}

export function versionKind(version: HfDocumentVersionSummary): VersionKind {
  if (version.source === "restore") return "restore"
  return version.author
}

function versionAuthorLabel(version: HfDocumentVersionSummary): string {
  return version.author === "koli" ? "Koli" : "You"
}

/** Groups newest-first versions under day labels; the first one is the latest. */
export function groupDocumentVersions(
  versions: ReadonlyArray<HfDocumentVersionSummary>,
  now: Date = new Date(),
): Array<VersionHistoryGroup> {
  const groups: Array<VersionHistoryGroup> = []
  versions.forEach((version, index) => {
    const label = formatVersionDay(version.updatedAt, now)
    let group = groups.at(-1)
    if (group?.label !== label) {
      group = { label, versions: [] }
      groups.push(group)
    }
    group.versions.push({
      id: version.id,
      time: formatVersionTime(version.updatedAt),
      author: versionAuthorLabel(version),
      kind: versionKind(version),
      latest: index === 0,
    })
  })
  return groups
}

export function describeVersionPreview(
  version: HfDocumentVersionSummary,
  now: Date = new Date(),
): { title: string; detail: string } {
  const who = version.author === "koli" ? "Koli" : "you"
  const action = version.source === "restore" ? "Restored by" : "Made by"
  return {
    title: `Viewing ${formatVersionDay(version.updatedAt, now)}, ${formatVersionTime(version.updatedAt)}`,
    detail: `${action} ${who} · Read only`,
  }
}
