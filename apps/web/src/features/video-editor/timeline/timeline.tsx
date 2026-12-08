import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useDragLayer, useDrop } from "react-dnd"
import { useQueryClient } from "@tanstack/react-query"
import { Timeline } from "@xzdarcy/react-timeline-editor"
import {
  getClipResizeBounds,
  hasTrackClipOverlap,
  useVideoEditorStore,
} from "../store/editor-store"
import { CLIP_EFFECT_IDS, selectVisibleClips } from "../store/selectors"
import { framesToSeconds, secondsToFrames } from "../utils/time"
import { MAX_TIMELINE_SECONDS } from "../utils/timeline-limit"
import { usePlayerRef } from "../engine/player-ref"
import {
  VIDEO_EDITOR_TEXT_PRESET_DRAG_TYPE,
  isPointerOverTimelineDropArea,
  registerTimelineDropPreviewClear,
} from "../utils/library-dnd"
import { ingestFileNodeClip } from "../utils/ingest-file-node-clip"
import { ingestTextPresetClip } from "../utils/ingest-text-preset-clip"
import { TrackHeaders } from "./track-headers"
import { VideoBlock } from "./renderers/video-block"
import { AudioBlock } from "./renderers/audio-block"
import { TextBlock } from "./renderers/text-block"
import { ImageBlock } from "./renderers/image-block"
import { CaptionBlock } from "./renderers/caption-block"
import { CLIP_ACCENT, clipSurface } from "./renderers/clip-shell"
import type {
  LibraryAssetDragItem,
  TextPresetDragItem,
} from "../utils/library-dnd"
import type { ProjectState, TrackType } from "../store/types"
import type {
  TimelineEditor,
  TimelineState,
} from "@xzdarcy/react-timeline-editor"
import type { TimelineEffect } from "@xzdarcy/timeline-engine"
import type { FileTreeNode } from "@/features/editor/types"
import type { ArboristNodeDragItem } from "@/features/editor/utils/arborist-dnd"
import { findNodeById } from "@/features/editor/stores/file-tree-cache"
import { useFileTreeStore } from "@/features/editor/stores/file-tree-store"
import { ARBORIST_NODE_DRAG_TYPE } from "@/features/editor/utils/arborist-dnd"

const ROW_HEIGHT = 44
const HEADERS_WIDTH = 140
const SCALE_WIDTH_BASE = 80
const SCALE_SECONDS = 5
const MAX_SCALE_COUNT = MAX_TIMELINE_SECONDS / SCALE_SECONDS
const START_LEFT = 20
// The library stacks a 32px ruler above the edit area, which our stylesheet
// offsets by a further 6px. Track headers need the same offset to line up.
const TIME_AREA_HEIGHT = 32
const EDIT_AREA_MARGIN_TOP = 6
const HEADERS_TOP_OFFSET = TIME_AREA_HEIGHT + EDIT_AREA_MARGIN_TOP
const DEFAULT_MEDIA_DURATION_SEC = 5
// Fraction of the dragged clip that must overlap a row for the drop to be
// treated as "insert into this track". Below this threshold the drop is
// interpreted as "create new track above/below", so a higher value here
// gives users a more forgiving margin to target the gap.
const INSERT_OVERLAP_THRESHOLD = 0.65

type DragGuide =
  | {
      mode: "insert"
      targetIndex: number
      valid: boolean
      insertFrame?: number | null
      isSameTrack?: boolean
    }
  | { mode: "create"; insertIndex: number }
  | null

// type ClipKind = 'video' | 'audio' | 'text' | 'image' | 'caption'
type MediaClipKind = "video" | "audio" | "image"
type ExternalClipKind = MediaClipKind | "text"

interface ExternalDropPreview {
  startSec: number
  startFrame: number
  guide: DragGuide
}

interface DragSession {
  clipId: string
  clipKind: TrackType
  clipLabel: string
  sourceTrackIndex: number
  startClientY: number | null
  lastClientY: number | null
  scrollTopAtStart: number
}

interface DragGhost {
  top: number
  left: number
  width: number
  height: number
  kind: TrackType
  label: string
  valid: boolean
}

export function VideoTimeline() {
  const playerRef = usePlayerRef()
  const queryClient = useQueryClient()
  const timelineStateRef = useRef<TimelineState | null>(null)
  const programmaticTimeRef = useRef(false)

  const fps = useVideoEditorStore((s) => s.fps)
  const zoomScale = useVideoEditorStore((s) => s.zoomScale)
  const currentFrame = useVideoEditorStore((s) => s.currentFrame)
  const durationInFrames = useVideoEditorStore((s) => s.durationInFrames)
  const tracks = useVideoEditorStore((s) => s.tracks)
  const viewport = useVideoEditorStore((s) => s.viewport)
  const selection = useVideoEditorStore((s) => s.selection)

  const moveClip = useVideoEditorStore((s) => s.moveClip)
  const moveClipToTrack = useVideoEditorStore((s) => s.moveClipToTrack)
  const insertClipOnTrack = useVideoEditorStore((s) => s.insertClipOnTrack)
  const moveClipToNewTrack = useVideoEditorStore((s) => s.moveClipToNewTrack)
  const resizeClip = useVideoEditorStore((s) => s.resizeClip)
  const seekToFrame = useVideoEditorStore((s) => s.seekToFrame)
  const selectClip = useVideoEditorStore((s) => s.selectClip)
  const setViewport = useVideoEditorStore((s) => s.setViewport)

  const [scrollTop, setScrollTop] = useState(0)
  const [scrollLeft, setScrollLeft] = useState(0)
  const [dragResetVersion, setDragResetVersion] = useState(0)
  const scrollTopRef = useRef(0)

  const scrollLeftRef = useRef(0)

  const tracksRef = useRef(tracks)
  useEffect(() => {
    tracksRef.current = tracks
  }, [tracks])

  const scaleWidthRef = useRef(0)
  const fpsRef = useRef(fps)
  useEffect(() => {
    fpsRef.current = fps
  }, [fps])

  // Memoize the windowed editor data on stable inputs so xzdarcy receives
  // a stable `editorData` reference unless underlying clip data actually
  // changes. Including currentFrame here would re-render every playback tick.
  const { rows, clipById } = useMemo(() => {
    void dragResetVersion
    const stateLike = {
      fps,
      tracks,
      viewport,
      selection,
      durationInFrames: 0,
      currentFrame: 0,
      aspectRatio: "16:9",
      width: 0,
      height: 0,
      zoomScale: 1,
      isPlaying: false,
    } as unknown as ProjectState
    return selectVisibleClips(stateLike)
  }, [fps, tracks, viewport, selection, dragResetVersion])

  const effects = useMemo<Record<string, TimelineEffect>>(
    () => ({
      [CLIP_EFFECT_IDS.video]: { id: CLIP_EFFECT_IDS.video, name: "Video" },
      [CLIP_EFFECT_IDS.audio]: { id: CLIP_EFFECT_IDS.audio, name: "Audio" },
      [CLIP_EFFECT_IDS.text]: { id: CLIP_EFFECT_IDS.text, name: "Text" },
      [CLIP_EFFECT_IDS.image]: { id: CLIP_EFFECT_IDS.image, name: "Image" },
      [CLIP_EFFECT_IDS.caption]: {
        id: CLIP_EFFECT_IDS.caption,
        name: "Caption",
      },
    }),
    [],
  )

  // Slave the xzdarcy cursor to the master `currentFrame` in the store.
  useEffect(() => {
    const t = timelineStateRef.current
    if (!t) return
    const seconds = framesToSeconds(currentFrame, fps)
    const cur = t.getTime()
    if (Math.abs(cur - seconds) > 0.005) {
      programmaticTimeRef.current = true
      t.setTime(seconds)
      // Allow self-triggered cursor events to be ignored on the same tick.
      const id = window.setTimeout(() => {
        programmaticTimeRef.current = false
      }, 0)
      return () => window.clearTimeout(id)
    }
  }, [currentFrame, fps])

  // Keep the virtualization viewport covering the whole project length so
  // every clip is rendered. (The architecture supports windowing; for v1 we
  // simply expand the viewport whenever duration changes.)
  useEffect(() => {
    const totalSec = framesToSeconds(durationInFrames, fps)
    setViewport(0, Math.max(60, totalSec + 5))
  }, [durationInFrames, fps, setViewport])

  const scaleWidth = Math.max(20, SCALE_WIDTH_BASE * zoomScale)
  scaleWidthRef.current = scaleWidth
  const minScaleCount = Math.min(
    MAX_SCALE_COUNT,
    Math.ceil(
      Math.max(20, framesToSeconds(durationInFrames, fps) / SCALE_SECONDS) + 4,
    ),
  )

  const handleSeek = useCallback(
    (timeSec: number) => {
      const frame = secondsToFrames(timeSec, fps)
      seekToFrame(frame)
      playerRef.current?.seekTo(frame)
    },
    [fps, seekToFrame, playerRef],
  )

  const handleClickTimeArea = useCallback<
    NonNullable<TimelineEditor["onClickTimeArea"]>
  >(
    (time) => {
      handleSeek(time)
      return true
    },
    [handleSeek],
  )

  const handleCursorDragEnd = useCallback<
    NonNullable<TimelineEditor["onCursorDragEnd"]>
  >(
    (time) => {
      if (programmaticTimeRef.current) return
      handleSeek(time)
    },
    [handleSeek],
  )

  // Use `onClickActionOnly` (not `onClickAction`) so that a click which is
  // actually the end of a drag/resize doesn't trigger selection. xzdarcy
  // suppresses this callback when the pointer moved between mousedown and
  // mouseup. We also stop propagation so the bubbling row click below
  // doesn't immediately clear the selection we just set.
  const handleClickActionOnly = useCallback<
    NonNullable<TimelineEditor["onClickActionOnly"]>
  >(
    (e, { action }) => {
      e.stopPropagation()
      selectClip(action.id)
    },
    [selectClip],
  )

  const handleClickRow = useCallback<NonNullable<TimelineEditor["onClickRow"]>>(
    (e) => {
      if (eventOriginatedOnAction(e)) return
      selectClip(null)
    },
    [selectClip],
  )

  // Cross-track DnD state. We piggy-back on xzdarcy's horizontal drag and
  // track the pointer's vertical motion ourselves with a window mousemove
  // listener attached for the duration of the gesture.
  const dragSessionRef = useRef<DragSession | null>(null)
  const dragGuideRef = useRef<DragGuide>(null)
  const dragLiveSecRef = useRef<{ start: number; end: number } | null>(null)
  const [dragGuide, setDragGuide] = useState<DragGuide>(null)
  const [editAreaRect, setEditAreaRect] = useState<DOMRect | null>(null)
  const [dragGhost, setDragGhost] = useState<DragGhost | null>(null)

  const externalDropGuideRef = useRef<DragGuide>(null)
  const externalDropPreviewRef = useRef<ExternalDropPreview | null>(null)
  const [externalDropGuide, setExternalDropGuide] = useState<DragGuide>(null)
  const [externalDropGhost, setExternalDropGhost] = useState<DragGhost | null>(
    null,
  )
  const [externalEditAreaRect, setExternalEditAreaRect] =
    useState<DOMRect | null>(null)

  const updateDragGuide = useCallback((next: DragGuide) => {
    const prev = dragGuideRef.current
    if (sameDragGuide(prev, next)) return
    dragGuideRef.current = next
    setDragGuide(next)
  }, [])

  const getEditAreaEl = useCallback((): HTMLElement | null => {
    const root = timelineStateRef.current?.target
    if (!root) return null
    return root.querySelector<HTMLElement>(".timeline-editor-edit-area")
  }, [])

  const finishDragSession = useCallback(() => {
    dragSessionRef.current = null
    dragLiveSecRef.current = null
    updateDragGuide(null)
    setEditAreaRect(null)
    setDragGhost(null)
  }, [updateDragGuide])

  const syncDragFeedback = useCallback(() => {
    const session = dragSessionRef.current
    if (!session) return
    const tracksList = tracksRef.current
    if (tracksList.length === 0) return

    const clip = findClipById(tracksList, session.clipId)
    if (!clip) return

    const sourceRowTop = session.sourceTrackIndex * ROW_HEIGHT
    const deltaPointer =
      session.startClientY !== null && session.lastClientY !== null
        ? session.lastClientY - session.startClientY
        : 0
    const deltaScroll = scrollTopRef.current - session.scrollTopAtStart
    const ghostTop = sourceRowTop + deltaPointer + deltaScroll

    const live = dragLiveSecRef.current
    const startSec =
      live?.start ?? framesToSeconds(clip.startFrame, fpsRef.current)
    const endSec = live?.end ?? framesToSeconds(clip.endFrame, fpsRef.current)
    const dragStartFrame = secondsToFrames(startSec, fpsRef.current)
    const dragEndFrame = secondsToFrames(endSec, fpsRef.current)

    const nextGuide = computeDragGuide(ghostTop, tracksList, clip.type, {
      dragStartFrame,
      dragEndFrame,
      sourceClip: clip,
      sourceTrackIndex: session.sourceTrackIndex,
    })
    updateDragGuide(nextGuide)

    const editArea = getEditAreaEl()
    if (!editArea) return
    const rect = editArea.getBoundingClientRect()
    setEditAreaRect(rect)

    if (nextGuide?.mode === "insert" && nextGuide.isSameTrack) {
      setDragGhost(null)
      return
    }

    const pxPerSec = scaleWidthRef.current / SCALE_SECONDS
    const widthLocal = Math.max(8, (endSec - startSec) * pxPerSec)
    const leftLocal = START_LEFT + startSec * pxPerSec
    const ghostScreenLeft = rect.left + leftLocal - scrollLeftRef.current
    const ghostScreenTop = rect.top + ghostTop - scrollTopRef.current
    const valid =
      nextGuide?.mode === "insert"
        ? nextGuide.valid
        : nextGuide?.mode === "create"
          ? true
          : true
    setDragGhost({
      top: ghostScreenTop,
      left: ghostScreenLeft,
      width: widthLocal,
      height: ROW_HEIGHT,
      kind: session.clipKind,
      label: session.clipLabel,
      valid,
    })
  }, [getEditAreaEl, updateDragGuide])

  const handleWindowMouseMove = useCallback(
    (e: MouseEvent) => {
      const session = dragSessionRef.current
      if (!session) return
      if (session.startClientY === null) {
        session.startClientY = e.clientY
      }
      session.lastClientY = e.clientY
      syncDragFeedback()
    },
    [syncDragFeedback],
  )

  const handleWindowMouseUp = useCallback(() => {
    // The xzdarcy onActionMoveEnd handler runs first (via library's mouseup)
    // and reads dragGuideRef. We just clean up the listeners afterwards.
    window.removeEventListener("mousemove", handleWindowMouseMove)
    window.removeEventListener("mouseup", handleWindowMouseUp)
    // Defer cleanup to next tick so onActionMoveEnd can still read the
    // session info if it fires after this in some browsers.
    window.setTimeout(() => {
      finishDragSession()
    }, 0)
  }, [finishDragSession, handleWindowMouseMove])

  const handleActionMoveStart = useCallback<
    NonNullable<TimelineEditor["onActionMoveStart"]>
  >(
    ({ action }) => {
      const tracksList = tracksRef.current
      const sourceTrackIndex = tracksList.findIndex((t) =>
        t.clips.some((c) => c.id === action.id),
      )
      if (sourceTrackIndex < 0) return
      const sourceClip = tracksList[sourceTrackIndex].clips.find(
        (c) => c.id === action.id,
      )
      if (!sourceClip) return
      dragSessionRef.current = {
        clipId: action.id,
        clipKind: sourceClip.type,
        clipLabel: clipDisplayLabel(sourceClip),
        sourceTrackIndex,
        startClientY: null,
        lastClientY: null,
        scrollTopAtStart: scrollTopRef.current,
      }
      dragLiveSecRef.current = {
        start: framesToSeconds(sourceClip.startFrame, fpsRef.current),
        end: framesToSeconds(sourceClip.endFrame, fpsRef.current),
      }
      const editArea = getEditAreaEl()
      if (editArea) setEditAreaRect(editArea.getBoundingClientRect())
      window.addEventListener("mousemove", handleWindowMouseMove)
      window.addEventListener("mouseup", handleWindowMouseUp)
    },
    [getEditAreaEl, handleWindowMouseMove, handleWindowMouseUp],
  )

  // The timeline library rejects ruler clicks once scrollLeft is subtracted
  // from a finite maxScaleCount. Leave that prop unset so clicks past the
  // halfway point still move the playhead, and stop drags here instead.
  const withinTimeline = useCallback((end: number) => {
    return end <= MAX_TIMELINE_SECONDS + 0.001
  }, [])

  const handleActionMoving = useCallback<
    NonNullable<TimelineEditor["onActionMoving"]>
  >(
    ({ start, end }) => {
      if (!withinTimeline(end)) return false
      dragLiveSecRef.current = { start, end }
      syncDragFeedback()
    },
    [syncDragFeedback, withinTimeline],
  )

  const handleActionResizing = useCallback<
    NonNullable<TimelineEditor["onActionResizing"]>
  >(
    ({ action, start, end, dir }) => {
      if (!withinTimeline(end)) return false
      const tracksList = tracksRef.current
      const track = tracksList.find((t) =>
        t.clips.some((c) => c.id === action.id),
      )
      const clip = track?.clips.find((c) => c.id === action.id)
      if (track && clip) {
        const { minStartFrame, maxEndFrame } = getClipResizeBounds(
          track,
          clip,
          fpsRef.current,
        )
        if (dir === "left") {
          const nextStartFrame = secondsToFrames(start, fpsRef.current)
          if (nextStartFrame < minStartFrame) return false
        } else {
          const nextEndFrame = secondsToFrames(end, fpsRef.current)
          if (nextEndFrame > maxEndFrame) return false
        }
      }
    },
    [withinTimeline],
  )

  const handleActionMoveEnd = useCallback<
    NonNullable<TimelineEditor["onActionMoveEnd"]>
  >(
    ({ action, start }) => {
      const clip = clipById[action.id]
      if (!clip) return

      const newStartFrame = secondsToFrames(start, fps)
      const length = clip.endFrame - clip.startFrame
      const newEndFrame = newStartFrame + length
      const delta = newStartFrame - clip.startFrame
      const guide = dragGuideRef.current
      const tracksList = tracksRef.current
      const sourceTrackIndex = tracksList.findIndex((t) =>
        t.clips.some((c) => c.id === clip.id),
      )
      const snapBack = () => setDragResetVersion((v) => v + 1)

      if (!guide) {
        const sourceTrack =
          sourceTrackIndex >= 0 ? tracksList[sourceTrackIndex] : undefined
        if (sourceTrack) {
          const insertFrame = computeTrackInsertFrame(
            sourceTrack,
            newStartFrame,
            newEndFrame,
            clip,
          )
          if (insertFrame != null) {
            const ok = insertClipOnTrack(clip.id, sourceTrack.id, insertFrame)
            if (!ok) snapBack()
            return
          }
          if (
            hasTrackClipOverlap(
              sourceTrack,
              newStartFrame,
              newEndFrame,
              clip.id,
            )
          ) {
            snapBack()
            return
          }
        }
        if (delta !== 0) moveClip(clip.id, delta)
        else snapBack()
        return
      }

      if (guide.mode === "insert") {
        if (guide.targetIndex < 0 || guide.targetIndex >= tracksList.length) {
          snapBack()
          return
        }
        if (!guide.valid) {
          // Type mismatch: snap back, no-op.
          snapBack()
          return
        }
        const target = tracksList[guide.targetIndex]
        const insertFrame =
          guide.insertFrame ??
          computeTrackInsertFrame(target, newStartFrame, newEndFrame, clip)

        if (insertFrame != null) {
          const ok = insertClipOnTrack(clip.id, target.id, insertFrame)
          if (!ok) snapBack()
          return
        }

        if (hasTrackClipOverlap(target, newStartFrame, newEndFrame, clip.id)) {
          // Overlaps another clip without reaching its far end: do not overlap,
          // keep clips in their current positions.
          snapBack()
          return
        }

        if (guide.targetIndex === sourceTrackIndex) {
          if (delta !== 0) moveClip(clip.id, delta)
          else snapBack()
          return
        }

        const ok = moveClipToTrack(clip.id, target.id, newStartFrame)
        if (!ok) snapBack()
        return
      }

      // mode === 'create' — create a new track at the gap.
      // If the gap falls right where the source clip is the only inhabitant
      // of its track (i.e. moving it would leave a hole and re-create the
      // same kind of track), the result is functionally a no-op visually but
      // the track id changes. Avoid that churn when the gap is the source
      // row's own boundary.
      const gap = guide.insertIndex
      const isSourceOnly =
        sourceTrackIndex >= 0 &&
        tracksList[sourceTrackIndex]?.clips.length === 1
      const sourceRowGapTop = sourceTrackIndex
      const sourceRowGapBottom = sourceTrackIndex + 1
      if (
        isSourceOnly &&
        (gap === sourceRowGapTop || gap === sourceRowGapBottom)
      ) {
        if (delta !== 0) moveClip(clip.id, delta)
        else snapBack()
        return
      }
      moveClipToNewTrack(clip.id, gap, newStartFrame)
    },
    [
      clipById,
      fps,
      insertClipOnTrack,
      moveClip,
      moveClipToNewTrack,
      moveClipToTrack,
    ],
  )

  const handleActionResizeEnd = useCallback<
    NonNullable<TimelineEditor["onActionResizeEnd"]>
  >(
    ({ action, start, end, dir }) => {
      const clip = clipById[action.id]
      if (!clip) return
      if (dir === "left") {
        resizeClip(clip.id, "left", secondsToFrames(start, fps))
      } else {
        resizeClip(clip.id, "right", secondsToFrames(end, fps))
      }
    },
    [clipById, fps, resizeClip],
  )

  const getActionRender = useCallback<
    NonNullable<TimelineEditor["getActionRender"]>
  >(
    (action) => {
      const clip = clipById[action.id]
      if (!clip) {
        return (
          <div className="flex h-full w-full items-center rounded-md border border-border bg-card px-2 text-[11px] text-muted-foreground">
            {action.id}
          </div>
        )
      }
      const selected = !!action.selected
      if (clip.type === "video") {
        return (
          <VideoBlock
            clip={clip}
            selected={selected}
            durationSec={framesToSeconds(
              clip.sourceDurationInFrames || clip.endFrame - clip.startFrame,
              fps,
            )}
          />
        )
      }
      if (clip.type === "audio") {
        return <AudioBlock clip={clip} selected={selected} />
      }
      if (clip.type === "image") {
        return <ImageBlock clip={clip} selected={selected} />
      }
      if (clip.type === "caption") {
        return (
          <CaptionBlock
            clip={clip}
            selected={selected}
            durationSec={framesToSeconds(clip.endFrame - clip.startFrame, fps)}
          />
        )
      }
      return <TextBlock clip={clip} selected={selected} />
    },
    [clipById, fps],
  )

  const handleScroll = useCallback<NonNullable<TimelineEditor["onScroll"]>>(
    (p) => {
      scrollLeftRef.current = p.scrollLeft
      scrollTopRef.current = p.scrollTop
      setScrollLeft(p.scrollLeft)
      setScrollTop(p.scrollTop)
    },
    [],
  )

  const scrollFromTrackHeaders = useCallback(
    (event: WheelEvent) => {
      const timeline = timelineStateRef.current
      const editArea = getEditAreaEl()
      const scroller = editArea?.querySelector<HTMLElement>(
        ".ReactVirtualized__Grid",
      )
      if (!timeline || !scroller) return

      const deltaY = wheelDeltaPixels(event, event.deltaY)
      if (deltaY === 0) return

      event.preventDefault()

      const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
      const nextTop = clamp(scrollTopRef.current + deltaY, 0, maxTop)
      scrollTopRef.current = nextTop
      timeline.setScrollTop(nextTop)
    },
    [getEditAreaEl],
  )

  const onChange = useCallback<NonNullable<TimelineEditor["onChange"]>>(
    () => false,
    [],
  )

  // Detach window listeners on unmount as a safety net.
  useEffect(() => {
    return () => {
      window.removeEventListener("mousemove", handleWindowMouseMove)
      window.removeEventListener("mouseup", handleWindowMouseUp)
    }
  }, [handleWindowMouseMove, handleWindowMouseUp])

  const clearExternalDropPreview = useCallback(() => {
    externalDropGuideRef.current = null
    externalDropPreviewRef.current = null
    setExternalDropGuide(null)
    setExternalDropGhost(null)
    setExternalEditAreaRect(null)
  }, [])

  // Hover only fires while over the timeline, so leaving it never clears the
  // guide. Watch pointer position + drag lifecycle and flush when appropriate.
  const externalDragOverlay = useDragLayer((monitor) => {
    const type = monitor.getItemType()
    const isLibraryDrag =
      monitor.isDragging() &&
      (type === ARBORIST_NODE_DRAG_TYPE ||
        type === VIDEO_EDITOR_TEXT_PRESET_DRAG_TYPE)
    const offset = monitor.getClientOffset()
    return {
      isLibraryDrag,
      hasOffset: offset != null,
      overTimeline: isPointerOverTimelineDropArea(offset),
      // Force updates as the pointer moves so leave detection is timely.
      x: offset?.x ?? null,
      y: offset?.y ?? null,
    }
  })

  useEffect(() => {
    registerTimelineDropPreviewClear(clearExternalDropPreview)
    return () => registerTimelineDropPreviewClear(null)
  }, [clearExternalDropPreview])

  useEffect(() => {
    // Drag finished (cancel / drop outside) — always clear.
    if (!externalDragOverlay.isLibraryDrag) {
      clearExternalDropPreview()
      return
    }
    // Still dragging: clear as soon as the pointer leaves the timeline.
    // Ignore frames with a null offset so we don't flash-clear mid-drag.
    if (externalDragOverlay.hasOffset && !externalDragOverlay.overTimeline) {
      clearExternalDropPreview()
    }
  }, [
    externalDragOverlay.isLibraryDrag,
    externalDragOverlay.hasOffset,
    externalDragOverlay.overTimeline,
    clearExternalDropPreview,
  ])

  const updateExternalDropPreview = useCallback(
    (
      clientX: number,
      clientY: number,
      clipType: ExternalClipKind,
      label: string,
    ) => {
      const editArea = getEditAreaEl()
      if (!editArea) return

      const rect = editArea.getBoundingClientRect()
      const tracksList = tracksRef.current
      const localY = clientY - rect.top + scrollTopRef.current
      const ghostTop = localY - ROW_HEIGHT / 2

      const pxPerSec = scaleWidthRef.current / SCALE_SECONDS
      const localX = clientX - rect.left + scrollLeftRef.current - START_LEFT
      const startSec = Math.max(0, localX / pxPerSec)
      const startFrame = secondsToFrames(startSec, fpsRef.current)
      const defaultDurationFrames = secondsToFrames(
        DEFAULT_MEDIA_DURATION_SEC,
        fpsRef.current,
      )
      const nextGuide = computeDragGuide(ghostTop, tracksList, clipType, {
        dragStartFrame: startFrame,
        dragEndFrame: startFrame + defaultDurationFrames,
        sourceClip: null,
        sourceTrackIndex: -1,
      })
      const widthLocal = Math.max(8, DEFAULT_MEDIA_DURATION_SEC * pxPerSec)
      const leftLocal = START_LEFT + startSec * pxPerSec
      const valid =
        nextGuide?.mode === "insert"
          ? nextGuide.valid
          : nextGuide?.mode === "create"
            ? true
            : true

      externalDropPreviewRef.current = {
        startSec,
        startFrame,
        guide: nextGuide,
      }

      if (!sameDragGuide(externalDropGuideRef.current, nextGuide)) {
        externalDropGuideRef.current = nextGuide
        setExternalDropGuide(nextGuide)
      }
      setExternalEditAreaRect(rect)
      setExternalDropGhost({
        top: rect.top + ghostTop - scrollTopRef.current,
        left: rect.left + leftLocal - scrollLeftRef.current,
        width: widthLocal,
        height: ROW_HEIGHT,
        kind: clipType,
        label,
        valid,
      })
    },
    [getEditAreaEl],
  )

  const resolveDraggedMedia = useCallback(
    (
      item: ArboristNodeDragItem | LibraryAssetDragItem,
    ): {
      id: string
      name: string
      format: MediaClipKind
      url?: string | null
      source?: string | null
    } | null => {
      if ("fromLibrary" in item) {
        if (!["video", "audio", "image"].includes(item.format)) return null
        return {
          id: item.id,
          name: item.label,
          format: item.format,
          url: item.url,
          source: item.source,
        }
      }

      const { projectId, rootFolderId } = useFileTreeStore.getState()
      if (!projectId) return null
      const node = findNodeById(queryClient, projectId, rootFolderId, item.id)
      if (!isMediaFileNode(node)) return null
      return {
        id: node.id,
        name: node.name,
        format: node.type,
      }
    },
    [queryClient],
  )

  const [, dropTimeline] = useDrop(
    () => ({
      accept: [ARBORIST_NODE_DRAG_TYPE, VIDEO_EDITOR_TEXT_PRESET_DRAG_TYPE],
      hover(
        item: ArboristNodeDragItem | LibraryAssetDragItem | TextPresetDragItem,
        monitor,
      ) {
        if (!monitor.isOver({ shallow: true })) {
          clearExternalDropPreview()
          return
        }
        const offset = monitor.getClientOffset()
        if (!offset) return

        const itemType = monitor.getItemType()
        if (itemType === VIDEO_EDITOR_TEXT_PRESET_DRAG_TYPE) {
          const preset = item as TextPresetDragItem
          updateExternalDropPreview(offset.x, offset.y, "text", preset.label)
          return
        }

        const media = resolveDraggedMedia(
          item as ArboristNodeDragItem | LibraryAssetDragItem,
        )
        if (!media) {
          clearExternalDropPreview()
          return
        }
        updateExternalDropPreview(offset.x, offset.y, media.format, media.name)
      },
      drop(
        item: ArboristNodeDragItem | LibraryAssetDragItem | TextPresetDragItem,
        monitor,
      ) {
        const preview = externalDropPreviewRef.current
        clearExternalDropPreview()

        const itemType = monitor.getItemType()
        if (itemType === VIDEO_EDITOR_TEXT_PRESET_DRAG_TYPE) {
          const preset = item as TextPresetDragItem
          ingestTextPresetClip({
            style: preset.style,
            startFrame: preview?.startFrame ?? 0,
            guide: preview?.guide ?? null,
          })
          return
        }

        const media = resolveDraggedMedia(
          item as ArboristNodeDragItem | LibraryAssetDragItem,
        )
        if (!media) return

        const activeProjectId = useVideoEditorStore.getState().projectId
        if (!activeProjectId) return

        void ingestFileNodeClip({
          projectId: activeProjectId,
          node: media,
          startFrame: preview?.startFrame ?? 0,
          guide: preview?.guide ?? null,
        }).catch((err) => {
          console.error("[timeline] failed to ingest file node clip:", err)
        })
      },
    }),
    [clearExternalDropPreview, updateExternalDropPreview, resolveDraggedMedia],
  )

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex flex-1 overflow-hidden">
        <TrackHeaders
          rowHeight={ROW_HEIGHT}
          scrollTop={scrollTop}
          width={HEADERS_WIDTH}
          topOffset={HEADERS_TOP_OFFSET}
          onWheelScroll={scrollFromTrackHeaders}
        />
        <div
          ref={(node) => {
            dropTimeline(node)
          }}
          className="relative flex-1 overflow-hidden"
          data-video-editor-timeline-drop=""
        >
          <Timeline
            ref={(node) => {
              timelineStateRef.current = node
            }}
            editorData={rows}
            effects={effects}
            scale={SCALE_SECONDS}
            scaleWidth={scaleWidth}
            scaleSplitCount={5}
            startLeft={20}
            rowHeight={ROW_HEIGHT}
            minScaleCount={minScaleCount}
            autoScroll
            dragLine
            autoReRender
            onScroll={handleScroll}
            onClickTimeArea={handleClickTimeArea}
            onCursorDragEnd={handleCursorDragEnd}
            onClickActionOnly={handleClickActionOnly}
            onClickRow={handleClickRow}
            onActionMoveStart={handleActionMoveStart}
            onActionMoving={handleActionMoving}
            onActionMoveEnd={handleActionMoveEnd}
            onActionResizing={handleActionResizing}
            onActionResizeEnd={handleActionResizeEnd}
            getActionRender={getActionRender}
            onChange={onChange}
            style={{ height: "100%", width: "100%" }}
          />
        </div>
      </div>
      <CrossTrackDragOverlay
        guide={dragGuide ?? externalDropGuide}
        editAreaRect={editAreaRect ?? externalEditAreaRect}
        scrollTop={scrollTop}
        scrollLeft={scrollLeft}
        scaleWidth={scaleWidth}
        fps={fps}
      />
      <DragGhostOverlay ghost={dragGhost ?? externalDropGhost} />
    </div>
  )
}

interface CrossTrackDragOverlayProps {
  guide: DragGuide
  editAreaRect: DOMRect | null
  scrollTop: number
  scrollLeft: number
  scaleWidth: number
  fps: number
}

function CrossTrackDragOverlay({
  guide,
  editAreaRect,
  scrollTop,
  scrollLeft,
  scaleWidth,
  fps,
}: CrossTrackDragOverlayProps) {
  if (!guide || !editAreaRect) return null
  if (typeof document === "undefined") return null

  if (guide.mode === "insert") {
    if (guide.isSameTrack && guide.insertFrame == null) {
      return null
    }
    const top = editAreaRect.top + guide.targetIndex * ROW_HEIGHT - scrollTop
    const pxPerSec = scaleWidth / SCALE_SECONDS
    const insertLeft =
      guide.valid && guide.insertFrame != null
        ? editAreaRect.left +
          START_LEFT +
          framesToSeconds(guide.insertFrame, fps) * pxPerSec -
          scrollLeft
        : null

    return createPortal(
      <>
        {!guide.isSameTrack ? (
          <div
            className="pointer-events-none fixed z-50"
            style={{
              top,
              left: editAreaRect.left,
              width: editAreaRect.width,
              height: ROW_HEIGHT,
            }}
          >
            <div
              className={
                "h-full w-full rounded-md border-2 " +
                (guide.valid
                  ? "border-primary/80 bg-primary/10"
                  : "border-destructive/80 bg-destructive/10")
              }
            />
          </div>
        ) : null}
        {insertLeft != null ? (
          <div
            className="pointer-events-none fixed z-50 flex flex-col items-center"
            style={{
              top: top - 3,
              left: insertLeft - 5,
              width: 10,
              height: ROW_HEIGHT + 6,
            }}
            data-testid="timeline-insert-indicator"
          >
            <div className="size-2.5 shrink-0 rounded-full bg-primary shadow-[0_0_6px] shadow-primary" />
            <div className="w-0.5 flex-1 bg-primary shadow-[0_0_8px] shadow-primary" />
            <div className="size-2.5 shrink-0 rounded-full bg-primary shadow-[0_0_6px] shadow-primary" />
          </div>
        ) : null}
      </>,
      document.body,
    )
  }

  const top =
    editAreaRect.top + guide.insertIndex * ROW_HEIGHT - scrollTop - 1.5
  return createPortal(
    <div
      className="pointer-events-none fixed z-50"
      style={{
        top,
        left: editAreaRect.left,
        width: editAreaRect.width,
        height: 3,
      }}
    >
      <div className="h-full w-full rounded-full bg-primary shadow-[0_0_6px] shadow-primary/70" />
    </div>,
    document.body,
  )
}

function eventOriginatedOnAction(
  e: { target: EventTarget | null } | null | undefined,
): boolean {
  if (!e) return false
  const target = e.target
  if (!(target instanceof Element)) return false
  return Boolean(target.closest(".timeline-editor-action"))
}

function findClipById<TClip extends { id: string }>(
  tracks: ReadonlyArray<{ clips: ReadonlyArray<TClip> }>,
  clipId: string,
): TClip | null {
  for (const t of tracks) {
    for (const c of t.clips) {
      if (c.id === clipId) return c
    }
  }
  return null
}

function isMediaFileNode(
  node: FileTreeNode | null | undefined,
): node is FileTreeNode & { type: MediaClipKind } {
  return (
    !!node &&
    !node.directory &&
    !!node.type &&
    ["video", "audio", "image"].includes(node.type)
  )
}

export function computeTrackInsertFrame(
  track: Readonly<{
    id: string
    clips: ReadonlyArray<{ id: string; startFrame: number; endFrame: number }>
  }>,
  dragStartFrame: number,
  dragEndFrame: number,
  sourceClip?: {
    id: string
    trackId: string
    startFrame: number
    endFrame: number
  } | null,
): number | null {
  let targetSibling: {
    id: string
    startFrame: number
    endFrame: number
  } | null = null
  let bestOverlap = 0

  for (const other of track.clips) {
    if (other.id === sourceClip?.id) continue
    const overlap =
      Math.min(dragEndFrame, other.endFrame) -
      Math.max(dragStartFrame, other.startFrame)
    if (overlap > bestOverlap) {
      bestOverlap = overlap
      targetSibling = other
    }
  }

  if (!targetSibling) return null

  const siblingLen = Math.max(
    1,
    targetSibling.endFrame - targetSibling.startFrame,
  )
  const edgeMargin = Math.max(1, Math.floor(siblingLen * 0.35))

  if (sourceClip?.trackId === track.id) {
    if (sourceClip.startFrame >= targetSibling.endFrame) {
      // Dragging leftward across targetSibling: show indicator when reaching its left end.
      if (dragStartFrame <= targetSibling.startFrame + edgeMargin) {
        return targetSibling.startFrame
      }
      return null
    }
    if (sourceClip.endFrame <= targetSibling.startFrame) {
      // Dragging rightward across targetSibling: show indicator when reaching its right end.
      if (dragEndFrame >= targetSibling.endFrame - edgeMargin) {
        return targetSibling.endFrame
      }
      return null
    }
  }

  const nearLeft = dragStartFrame <= targetSibling.startFrame + edgeMargin
  const nearRight = dragEndFrame >= targetSibling.endFrame - edgeMargin
  if (nearLeft && nearRight) {
    const mid = targetSibling.startFrame + siblingLen / 2
    const dragMid = (dragStartFrame + dragEndFrame) / 2
    return dragMid <= mid ? targetSibling.startFrame : targetSibling.endFrame
  }
  if (nearLeft) return targetSibling.startFrame
  if (nearRight) return targetSibling.endFrame
  return null
}

function computeDragGuide(
  ghostTop: number,
  tracksList: ReadonlyArray<{
    id: string
    type: string
    clips: ReadonlyArray<{ id: string; startFrame: number; endFrame: number }>
  }>,
  clipType: string,
  insertContext?: {
    dragStartFrame: number
    dragEndFrame: number
    sourceClip: {
      id: string
      trackId: string
      startFrame: number
      endFrame: number
    } | null
    sourceTrackIndex: number
  },
): DragGuide {
  const ghostMid = ghostTop + ROW_HEIGHT / 2

  if (tracksList.length === 0) {
    return { mode: "create", insertIndex: 0 }
  }

  let bestRow = -1
  let bestOverlap = 0
  for (let i = 0; i < tracksList.length; i += 1) {
    const rowTop = i * ROW_HEIGHT
    const overlap = Math.max(
      0,
      Math.min(ghostTop + ROW_HEIGHT, rowTop + ROW_HEIGHT) -
        Math.max(ghostTop, rowTop),
    )
    if (overlap > bestOverlap) {
      bestOverlap = overlap
      bestRow = i
    }
  }

  if (bestRow >= 0 && bestOverlap / ROW_HEIGHT > INSERT_OVERLAP_THRESHOLD) {
    const target = tracksList[bestRow]
    const valid = target.type === clipType
    const insertFrame =
      valid && insertContext
        ? computeTrackInsertFrame(
            target,
            insertContext.dragStartFrame,
            insertContext.dragEndFrame,
            insertContext.sourceClip,
          )
        : null
    const isSameTrack =
      insertContext != null && bestRow === insertContext.sourceTrackIndex
    return {
      mode: "insert",
      targetIndex: bestRow,
      valid,
      insertFrame,
      isSameTrack,
    }
  }

  let bestGap = 0
  let bestDist = Infinity
  for (let g = 0; g <= tracksList.length; g += 1) {
    const gapY = g * ROW_HEIGHT
    const dist = Math.abs(ghostMid - gapY)
    if (dist < bestDist) {
      bestDist = dist
      bestGap = g
    }
  }
  return { mode: "create", insertIndex: bestGap }
}

function sameDragGuide(a: DragGuide, b: DragGuide): boolean {
  if (a === b) return true
  if (!a || !b) return false
  if (a.mode !== b.mode) return false
  if (a.mode === "insert" && b.mode === "insert") {
    return (
      a.targetIndex === b.targetIndex &&
      a.valid === b.valid &&
      (a.insertFrame ?? null) === (b.insertFrame ?? null) &&
      Boolean(a.isSameTrack) === Boolean(b.isSameTrack)
    )
  }
  if (a.mode === "create" && b.mode === "create") {
    return a.insertIndex === b.insertIndex
  }
  return false
}

function wheelDeltaPixels(event: WheelEvent, delta: number): number {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) return delta * 16
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) return delta * ROW_HEIGHT
  return delta
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function clipDisplayLabel(clip: {
  type: TrackType
  fileName?: string
  text?: string
  captions?: { text: string }
}): string {
  if (clip.type === "text") return clip.text || "Text"
  if (clip.type === "caption") return clip.captions?.text || "Caption"
  return clip.fileName || clip.type
}

interface DragGhostOverlayProps {
  ghost: DragGhost | null
}

function DragGhostOverlay({ ghost }: DragGhostOverlayProps) {
  if (!ghost) return null
  if (typeof document === "undefined") return null
  const accent = CLIP_ACCENT[ghost.kind]
  return createPortal(
    <div
      className="pointer-events-none fixed z-50"
      style={{
        top: ghost.top,
        left: ghost.left,
        width: ghost.width,
        height: ghost.height,
        opacity: ghost.valid ? 0.95 : 0.6,
      }}
    >
      <div
        className="flex h-full w-full items-center overflow-hidden rounded-md px-2 text-[11px] font-medium text-foreground shadow-lg"
        style={{
          background: clipSurface(ghost.kind, true),
          border: `1.5px dashed ${ghost.valid ? accent : "var(--destructive)"}`,
        }}
      >
        <span className="truncate">{ghost.label}</span>
      </div>
    </div>,
    document.body,
  )
}
