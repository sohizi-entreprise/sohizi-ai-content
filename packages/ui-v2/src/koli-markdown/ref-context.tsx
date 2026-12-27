import * as React from "react"
import { parseBlockDirectiveLine } from "./directive-grammar"
import { isKoliRefType, isKoliReferenceType, uniqueKoliRefSlug } from "./model"
import type { KoliRefType } from "./model"

export interface KoliRefData {
  id: string
  slug: string
  type: KoliRefType
  name: string
  description?: string
  imageUrl?: string
  summary?: string
}

/**
 * Returns the item, `null` when the resolver owns that slug/type and it does
 * not exist, or `undefined` when it has no opinion.
 */
export type KoliRefResolver = (
  key: string,
  type?: KoliRefType,
) => KoliRefData | null | undefined

export interface KoliRefContextValue {
  resolve: KoliRefResolver
  onOpenRef?: (ref: KoliRefData) => void
  onSeek?: (seconds: number) => void
}

const KoliRefContext = React.createContext<KoliRefContextValue>({
  resolve: () => undefined,
})

export interface KoliRefResolverProviderProps {
  resolve?: KoliRefResolver
  /** Items keyed by slug (and id), e.g. definitions found in the current document. */
  refs?: ReadonlyArray<KoliRefData>
  onOpenRef?: (ref: KoliRefData) => void
  onSeek?: (seconds: number) => void
  children: React.ReactNode
}

/**
 * Nested providers fall back to their parent: the innermost resolver that
 * knows a slug wins.
 */
export function KoliRefResolverProvider({
  resolve,
  refs,
  onOpenRef,
  onSeek,
  children,
}: KoliRefResolverProviderProps) {
  const parent = React.useContext(KoliRefContext)

  const refsByKey = React.useMemo(() => {
    const map = new Map<string, KoliRefData>()
    for (const ref of refs ?? []) {
      map.set(ref.slug, ref)
      map.set(ref.id, ref)
    }
    return map
  }, [refs])

  const value = React.useMemo<KoliRefContextValue>(
    () => ({
      resolve: (key, type) => {
        const own = resolve?.(key, type)
        if (own) return own
        const local = refsByKey.get(key)
        if (local && (!type || local.type === type)) return local
        const inherited = parent.resolve(key, type)
        if (inherited !== undefined) return inherited
        return own
      },
      onOpenRef: onOpenRef ?? parent.onOpenRef,
      onSeek: onSeek ?? parent.onSeek,
    }),
    [resolve, refsByKey, parent, onOpenRef, onSeek],
  )

  return (
    <KoliRefContext.Provider value={value}>{children}</KoliRefContext.Provider>
  )
}

export function useKoliRefContext(): KoliRefContextValue {
  return React.useContext(KoliRefContext)
}

export interface UseKoliRefResult {
  data: KoliRefData | null
  missing: boolean
}

export function useKoliRef(key: string, type?: KoliRefType): UseKoliRefResult {
  const { resolve } = React.useContext(KoliRefContext)
  const resolved = key ? resolve(key, type) : undefined
  return { data: resolved ?? null, missing: resolved === null }
}

const ENTITY_SUMMARY_KEYS = ["age", "build", "setting", "material", "scale"]

/** Collects items defined in a markdown document (`:::character[...]{id=…}`, `::voice…`). */
export function collectKoliDefinitions(markdown: string): Array<KoliRefData> {
  const definitions: Array<KoliRefData> = []
  const takenSlugs: Array<string> = []
  const lines = markdown.split("\n")
  for (let index = 0; index < lines.length; index += 1) {
    const parsed = parseBlockDirectiveLine(lines[index] ?? "")
    if (!parsed || !isKoliRefType(parsed.name)) continue
    const id = parsed.attributes.id
    if (!id) continue
    let imageUrl: string | undefined
    let description: string | undefined
    if (parsed.colons >= 3) {
      for (let inner = index + 1; inner < lines.length; inner += 1) {
        const line = lines[inner] ?? ""
        if (/^:{3,}\s*$/.test(line)) break
        const child = parseBlockDirectiveLine(line)
        if (child?.name === "image" && !imageUrl)
          imageUrl = child.attributes.src
        else if (!child && line.trim() && !description)
          description = line.trim()
      }
    }
    const summaryParts = ENTITY_SUMMARY_KEYS.map(
      (key) => parsed.attributes[key],
    ).filter(Boolean)
    const name = parsed.label ?? id
    const slug = isKoliReferenceType(parsed.name)
      ? uniqueKoliRefSlug(parsed.name, name, takenSlugs)
      : id
    takenSlugs.push(slug)
    definitions.push({
      id,
      slug,
      type: parsed.name,
      name,
      description,
      imageUrl,
      summary: summaryParts.length > 0 ? summaryParts.join(" · ") : undefined,
    })
  }
  return definitions
}
