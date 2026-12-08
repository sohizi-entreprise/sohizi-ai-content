import { useState } from "react"
import {
  Copy,
  Magnet,
  Redo2,
  Scissors,
  Subtitles,
  Trash2,
  Type,
  Undo2,
} from "lucide-react"
import { Button } from "@sohizi/ui/button"
import { useTemporalStore, useVideoEditorStore } from "../../store/editor-store"
import { useSelectedClip } from "../../hooks/use-selected-clip"
import { ZoomSlider } from "../zoom-slider"
import { CaptionScopeDialog } from "./caption-scope-dialog"
import { cn } from "@/lib/utils"

interface TimelineToolbarProps {
  iconOnly?: boolean
  showInsertTools?: boolean
  projectId?: string
}

export function TimelineToolbar({
  iconOnly = false,
  showInsertTools = false,
  projectId,
}: TimelineToolbarProps) {
  const splitClipAtPlayhead = useVideoEditorStore((s) => s.splitClipAtPlayhead)
  const duplicateClip = useVideoEditorStore((s) => s.duplicateClip)
  const deleteClip = useVideoEditorStore((s) => s.deleteClip)
  const magnetEnabled = useVideoEditorStore((s) => s.magnetEnabled)
  const setMagnetEnabled = useVideoEditorStore((s) => s.setMagnetEnabled)
  const selectedClipIds = useVideoEditorStore((s) => s.selection.clipIds)
  const undo = useTemporalStore((s) => s.undo)
  const redo = useTemporalStore((s) => s.redo)
  const pastStates = useTemporalStore((s) => s.pastStates)
  const futureStates = useTemporalStore((s) => s.futureStates)

  const handleSplit = () => {
    const state = useVideoEditorStore.getState()
    const candidate = findIntersectingClipId(state, state.currentFrame)
    if (candidate) splitClipAtPlayhead(candidate)
  }

  const handleDuplicateSelected = () => {
    const newIds: Array<string> = []
    for (const id of [...selectedClipIds]) {
      const createdId = duplicateClip(id)
      if (createdId) newIds.push(createdId)
    }
    if (newIds.length > 1) {
      const store = useVideoEditorStore.getState()
      store.selectClip(newIds[0], false)
      for (let i = 1; i < newIds.length; i += 1) {
        store.selectClip(newIds[i], true)
      }
    }
  }

  const handleDeleteSelected = () => {
    for (const id of [...selectedClipIds]) deleteClip(id)
  }

  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border/60 px-3 bg-surface">
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          className="size-8"
          onClick={() => undo()}
          disabled={pastStates.length === 0}
          title="Undo"
        >
          <Undo2 className="size-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="size-8"
          onClick={() => redo()}
          disabled={futureStates.length === 0}
          title="Redo"
        >
          <Redo2 className="size-3.5" />
        </Button>

        <div className="mx-1 h-5 w-px bg-border" />

        <Button
          variant="ghost"
          size={iconOnly ? "icon-sm" : "sm"}
          className={
            iconOnly
              ? "size-8"
              : "h-8 gap-1.5 rounded-lg px-2 text-xs font-medium text-foreground"
          }
          onClick={handleSplit}
          title="Split at playhead"
          aria-label="Split at playhead"
          disabled={selectedClipIds.length === 0}
        >
          <Scissors className="size-3.5" />
          {iconOnly ? null : "Split"}
        </Button>
        <Button
          variant="ghost"
          size={iconOnly ? "icon-sm" : "sm"}
          className={
            iconOnly
              ? "size-8"
              : "h-8 gap-1.5 rounded-lg px-2 text-xs font-medium text-foreground"
          }
          onClick={handleDuplicateSelected}
          disabled={selectedClipIds.length === 0}
          title="Duplicate selected clip (⌘D)"
          aria-label="Duplicate selected clip"
        >
          <Copy className="size-3.5" />
          {iconOnly ? null : "Duplicate"}
        </Button>
        <Button
          variant="ghost"
          size={iconOnly ? "icon-sm" : "sm"}
          className={
            iconOnly
              ? "size-8 hover:text-destructive"
              : "h-8 gap-1.5 rounded-lg px-2 text-xs font-medium text-foreground hover:text-destructive"
          }
          onClick={handleDeleteSelected}
          disabled={selectedClipIds.length === 0}
          title="Delete selected clip"
          aria-label="Delete selected clip"
        >
          <Trash2 className="size-3.5" />
          {iconOnly ? null : "Delete"}
        </Button>
        <Button
          variant="ghost"
          size={iconOnly ? "icon-sm" : "sm"}
          className={cn(
            iconOnly
              ? "size-8"
              : "h-8 gap-1.5 rounded-lg px-2 text-xs font-medium text-foreground",
            magnetEnabled &&
              "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary",
          )}
          onClick={() => setMagnetEnabled(!magnetEnabled)}
          aria-pressed={magnetEnabled}
          title="Magnet: automatically close gaps between clips on each track"
          aria-label="Magnet: automatically close gaps between clips"
        >
          <Magnet className="size-3.5" />
          {iconOnly ? null : "Magnet"}
        </Button>

        {showInsertTools && projectId ? (
          <InsertTools projectId={projectId} />
        ) : null}
      </div>

      <ZoomSlider />
    </div>
  )
}

function InsertTools({ projectId }: { projectId: string }) {
  const [captionOpen, setCaptionOpen] = useState(false)
  const selectedClip = useSelectedClip()
  const canCaption =
    selectedClip?.type === "video" || selectedClip?.type === "audio"

  const handleAddText = () => {
    const state = useVideoEditorStore.getState()
    const trackId = state.insertTrackAt("text", 0)
    const clipId = state.addTextClip({
      trackId,
      text: "Text",
      startFrame: state.currentFrame,
      durationInFrames: state.fps * 5,
    })
    if (!clipId) {
      state.pruneEmptyTracks()
      return
    }
    state.selectClip(clipId)
  }

  return (
    <>
      <div className="mx-1 h-5 w-px bg-border" />
      <Button
        variant="ghost"
        size="icon-sm"
        className="size-8"
        onClick={handleAddText}
        title="Add text at playhead"
        aria-label="Add text at playhead"
      >
        <Type className="size-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        className="size-8"
        onClick={() => setCaptionOpen(true)}
        disabled={!canCaption}
        title={
          canCaption
            ? "Generate captions"
            : "Select a video or audio clip to generate captions"
        }
        aria-label="Generate captions"
      >
        <Subtitles className="size-3.5" />
      </Button>
      <CaptionScopeDialog
        projectId={projectId}
        open={captionOpen}
        onOpenChange={setCaptionOpen}
      />
    </>
  )
}

function findIntersectingClipId(
  state: ReturnType<typeof useVideoEditorStore.getState>,
  frame: number,
): string | null {
  const selected = state.selection.clipIds
  for (const track of state.tracks) {
    for (const clip of track.clips) {
      if (frame > clip.startFrame && frame < clip.endFrame) {
        if (selected.includes(clip.id)) return clip.id
      }
    }
  }
  for (const track of state.tracks) {
    for (const clip of track.clips) {
      if (frame > clip.startFrame && frame < clip.endFrame) return clip.id
    }
  }
  return null
}
