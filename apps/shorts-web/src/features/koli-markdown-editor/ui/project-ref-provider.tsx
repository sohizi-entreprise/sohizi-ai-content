import { useQuery } from "@tanstack/react-query"
import { useCallback, useMemo } from "react"
import { KoliRefResolverProvider, koliRefTypeFromKey } from "@sohizi/ui-v2"
import type { ReactNode } from "react"
import type { KoliRefData, KoliRefResolver, KoliRefType } from "@sohizi/ui-v2"
import type { HfReference, HfReferenceType } from "@/shared/api"
import { listProjectReferencesQueryOptions } from "@/shared/api"

const REFERENCE_TYPES: Record<HfReferenceType, KoliRefType> = {
  character: "character",
  location: "location",
  object: "object",
  brand: "brand",
  voice: "voice",
  font: "font",
}

const OWNED_TYPES = new Set<KoliRefType>(Object.values(REFERENCE_TYPES))

function toRefData(reference: HfReference): KoliRefData {
  return {
    id: reference.id,
    slug: reference.slug,
    type: REFERENCE_TYPES[reference.type],
    name: reference.name,
    description: reference.description ?? undefined,
    imageUrl: reference.imageUrl ?? undefined,
  }
}

/**
 * Resolves `ref` slugs against the project's references. Once they have loaded,
 * an unknown character, location, object, brand, voice or font slug resolves as
 * missing; other types fall through to definitions in the current document.
 */
export function ProjectKoliRefProvider({
  projectId,
  onSeek,
  children,
}: {
  projectId: string
  onSeek?: (seconds: number) => void
  children: ReactNode
}) {
  const referencesQuery = useQuery(listProjectReferencesQueryOptions(projectId))
  const loaded = referencesQuery.isSuccess

  const byKey = useMemo(() => {
    const map = new Map<string, KoliRefData>()
    for (const reference of referencesQuery.data ?? []) {
      const data = toRefData(reference)
      map.set(data.slug, data)
      map.set(data.id, data)
    }
    return map
  }, [referencesQuery.data])

  const resolve = useCallback<KoliRefResolver>(
    (key, type) => {
      const ref = byKey.get(key)
      if (ref && (!type || ref.type === type)) return ref
      if (!loaded) return undefined
      const inferred = type ?? koliRefTypeFromKey(key)
      return !inferred || OWNED_TYPES.has(inferred) ? null : undefined
    },
    [byKey, loaded],
  )

  return (
    <KoliRefResolverProvider resolve={resolve} onSeek={onSeek}>
      {children}
    </KoliRefResolverProvider>
  )
}
