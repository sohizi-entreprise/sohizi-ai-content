import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { buildAssetSections, countAssets } from "./asset-sections"
import type { HfAsset } from "@/shared/api"
import {
  listProjectAssetsQueryOptions,
  listProjectReferencesQueryOptions,
} from "@/shared/api"

const NO_ASSETS: Array<HfAsset> = []

export function useProjectAssets(projectId: string) {
  const assetsQuery = useQuery(listProjectAssetsQueryOptions(projectId))
  const referencesQuery = useQuery(listProjectReferencesQueryOptions(projectId))
  const assets = assetsQuery.data ?? NO_ASSETS
  const references = referencesQuery.data

  const sections = useMemo(
    () => buildAssetSections(assets, references ?? []),
    [assets, references],
  )

  return {
    assets,
    sections,
    total: countAssets(sections),
    isLoading: assetsQuery.isLoading || referencesQuery.isLoading,
    // A failed refresh keeps showing what was already loaded.
    isError: assetsQuery.isLoadingError || referencesQuery.isLoadingError,
    retry: () => {
      void assetsQuery.refetch()
      void referencesQuery.refetch()
    },
  }
}
