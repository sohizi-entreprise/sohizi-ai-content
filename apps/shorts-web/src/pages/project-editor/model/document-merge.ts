import { diff3Merge } from "node-diff3"

/**
 * Three-way merges the user's unsaved edits (`local`) with a newer server copy
 * (`remote`), both descended from `base`. Where both changed the same lines the
 * user's text wins; the other side stays available in version history.
 */
export function mergeDocumentContent(input: {
  base: string
  local: string
  remote: string
}): string {
  const { base, local, remote } = input
  if (local === base || local === remote) return remote
  if (remote === base) return local

  const regions = diff3Merge(
    local.split("\n"),
    base.split("\n"),
    remote.split("\n"),
  )
  return regions
    .flatMap((region) => (region.ok ? region.ok : region.conflict.a))
    .join("\n")
}
