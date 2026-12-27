import { useCallback } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { mergeSpec } from "./clip-settings"
import type {
  HfComposition,
  HfProjectBundle,
  HfProjectEdit,
  HfVideoClip,
} from "@/shared/api"
import { editProjectMutationOptions, hfVideoKeys } from "@/shared/api"

export type EditClip = (
  clipKey: string,
  buildSpecPatch: (clip: HfVideoClip) => Record<string, unknown>,
) => void

export type EditComposition = (
  buildPatch: (
    composition: HfComposition,
  ) => Partial<Pick<HfComposition, "transitions" | "variableValues">>,
) => void

export function applyProjectEdit(
  bundle: HfProjectBundle,
  edit: HfProjectEdit,
): HfProjectBundle {
  if (edit.kind === "clip") {
    return {
      ...bundle,
      clips: bundle.clips.map((clip) =>
        clip.clipKey === edit.clipKey
          ? { ...clip, spec: mergeSpec(clip.spec, edit.specPatch) }
          : clip,
      ),
    }
  }
  const { transitions, variableValues } = edit.patch
  return {
    ...bundle,
    composition: {
      ...bundle.composition,
      ...(transitions ? { transitions } : {}),
      variableValues: {
        ...bundle.composition.variableValues,
        ...variableValues,
      },
    },
  }
}

/**
 * Shows an edit straight away and saves it behind the scenes. Patches are built
 * from the cached project, so quick edits in a row never lose each other.
 */
export function useCompositionEdits(projectId: string) {
  const queryClient = useQueryClient()
  const { mutate, isError } = useMutation(editProjectMutationOptions(projectId))

  const run = useCallback(
    (buildEdit: (bundle: HfProjectBundle) => HfProjectEdit | null) => {
      const queryKey = hfVideoKeys.project(projectId)
      const bundle = queryClient.getQueryData<HfProjectBundle>(queryKey)
      const edit = bundle ? buildEdit(bundle) : null
      if (!bundle || !edit) return
      void queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, applyProjectEdit(bundle, edit))
      mutate(edit)
    },
    [mutate, projectId, queryClient],
  )

  const editClip: EditClip = useCallback(
    (clipKey, buildSpecPatch) =>
      run((bundle) => {
        const clip = bundle.clips.find((item) => item.clipKey === clipKey)
        return clip
          ? { kind: "clip", clipKey, specPatch: buildSpecPatch(clip) }
          : null
      }),
    [run],
  )

  const editComposition: EditComposition = useCallback(
    (buildPatch) =>
      run((bundle) => ({
        kind: "composition",
        patch: buildPatch(bundle.composition),
      })),
    [run],
  )

  return { editClip, editComposition, saveFailed: isError }
}
