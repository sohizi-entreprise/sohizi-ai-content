import {
  findCuts,
  findLooseTransitions,
  transitionAt,
} from "../model/cut-transitions"
import { ClipSettingsPanel } from "./clip-settings-panel"
import { TransitionSettingsPanel } from "./transition-settings-panel"
import type { TimelineSelection } from "../model/timeline"
import type { EditClip, EditComposition } from "../model/use-composition-edits"
import type { HfComposition, HfVideoClip } from "@/shared/api"

/** Settings for the selected clip, cut or transition. Empty when it is gone. */
export function TimelineSettingsPanel({
  selection,
  clips,
  composition,
  isStreaming,
  saveFailed,
  onEditClip,
  onEditComposition,
  onAskKoli,
  onClose,
}: {
  selection: TimelineSelection | null
  clips: ReadonlyArray<HfVideoClip>
  composition: HfComposition
  isStreaming: boolean
  saveFailed: boolean
  onEditClip: EditClip
  onEditComposition: EditComposition
  onAskKoli: (message: string) => void
  onClose: () => void
}) {
  if (!selection) return null

  if (selection.type === "clip") {
    const clip = clips.find((item) => item.clipKey === selection.clipKey)
    if (!clip) return null
    return (
      <ClipSettingsPanel
        key={clip.clipKey}
        clip={clip}
        composition={composition}
        isStreaming={isStreaming}
        saveFailed={saveFailed}
        onEditClip={onEditClip}
        onEditComposition={onEditComposition}
        onMakeAgain={() =>
          onAskKoli(
            `Make the clip "${clip.name}" (${clip.clipKey}) again with a fresh take. Keep its place and length on the timeline.`,
          )
        }
        onClose={onClose}
      />
    )
  }

  const cuts = findCuts(clips)
  const cut =
    selection.type === "cut"
      ? (cuts.find((item) => item.id === selection.cutId) ?? null)
      : null
  const transition = cut
    ? transitionAt(composition.transitions, cut.time)
    : selection.type === "transition"
      ? (findLooseTransitions(composition.transitions, cuts).find(
          (item) => item.id === selection.transitionId,
        ) ?? null)
      : null
  if (!cut && !transition) return null

  return (
    <TransitionSettingsPanel
      key={cut?.id ?? transition?.id}
      cut={cut}
      transition={transition}
      cuts={cuts}
      isStreaming={isStreaming}
      saveFailed={saveFailed}
      onEditComposition={onEditComposition}
      onSuggest={() => {
        if (!cut) return
        onAskKoli(
          `Suggest and add a transition for the cut from "${cut.from.name}" to "${cut.to.name}" at ${cut.time}s. Choose from dissolve, fade, wipe, slide or zoom.`,
        )
      }}
      onClose={onClose}
    />
  )
}
