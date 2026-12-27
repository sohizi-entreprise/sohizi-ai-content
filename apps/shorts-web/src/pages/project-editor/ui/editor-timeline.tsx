import { useMemo } from "react"
import {
  AudioClip,
  Clip,
  CutMarker,
  IconButton,
  Playhead,
  Slider,
  TrackHeader,
  TransitionClip,
} from "@sohizi/ui-v2"
import {
  SKIP_SECONDS,
  TIMELINE_ZOOM,
  TRACK_LABEL_WIDTH,
  computeTimelineMetrics,
  groupClipsByTrackRow,
  mapClipToVisualType,
} from "../model/timeline"
import {
  findCuts,
  findLooseTransitions,
  formatTransitionLength,
  transitionAt,
  transitionIcon,
  transitionLabel,
  transitionPreviewTime,
} from "../model/cut-transitions"
import type { TimelineSelection } from "../model/timeline"
import type { HfShaderTransition, HfVideoClip } from "@/shared/api"
import { formatClock } from "@/shared/lib"

export function EditorTimeline({
  clips,
  transitions,
  durationSeconds,
  currentTime,
  isPlaying,
  timelineZoom,
  selection,
  isDeletingClip,
  onTimelineZoomChange,
  onSelect,
  onDeleteClip,
  onSeek,
  onTogglePlay,
}: {
  clips: ReadonlyArray<HfVideoClip>
  transitions: ReadonlyArray<HfShaderTransition>
  durationSeconds: number
  currentTime: number
  isPlaying: boolean
  timelineZoom: number
  selection: TimelineSelection | null
  isDeletingClip: boolean
  onTimelineZoomChange: (zoom: number | ((prev: number) => number)) => void
  onSelect: (selection: TimelineSelection) => void
  onDeleteClip: (clipKey: string) => void
  onSeek: (timeSec: number) => void
  onTogglePlay: () => void
}) {
  const groupedLaneRows = useMemo(() => groupClipsByTrackRow(clips), [clips])
  const cuts = useMemo(() => findCuts(clips), [clips])
  const looseTransitions = useMemo(
    () => findLooseTransitions(transitions, cuts),
    [transitions, cuts],
  )
  const selectedClipKey = selection?.type === "clip" ? selection.clipKey : null

  const selectedClip: HfVideoClip | undefined = useMemo(
    () => clips.find((c) => c.clipKey === selectedClipKey),
    [clips, selectedClipKey],
  )

  const { zoomFactor, timeTicks, toTimelinePct, playheadPct } =
    computeTimelineMetrics({
      durationSeconds,
      currentTime,
      timelineZoom,
    })

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    onSeek(ratio * durationSeconds)
  }

  return (
    <section
      aria-label="Timeline"
      className="flex max-h-73 shrink-0 flex-col gap-2 overflow-hidden rounded-lg bg-surface-1 pb-2"
    >
      <div className="flex h-13 shrink-0 items-center gap-2 px-3">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <IconButton
            variant="Ghost"
            size="S"
            iconName="undo"
            label="Undo"
            disabled
          />
          <IconButton
            variant="Ghost"
            size="S"
            iconName="redo"
            label="Redo"
            disabled
          />
          <IconButton
            variant="Ghost"
            size="S"
            iconName="scissors"
            label="Split clip"
            disabled
          />
          <IconButton
            variant="Ghost"
            size="S"
            iconName="copy"
            label="Duplicate clip"
            disabled
          />
          <IconButton
            variant="Ghost"
            size="S"
            iconName="trash"
            label={selectedClip ? `Delete ${selectedClip.name}` : "Delete clip"}
            disabled={!selectedClip || isDeletingClip}
            onClick={() => {
              if (selectedClip) {
                onDeleteClip(selectedClip.clipKey)
              }
            }}
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <IconButton
            variant="Ghost"
            size="S"
            iconName="skip-back"
            label="Back 5 seconds"
            onClick={() => onSeek(currentTime - SKIP_SECONDS)}
          />
          <IconButton
            variant="Light"
            size="M"
            iconName={isPlaying ? "pause" : "play"}
            label={isPlaying ? "Pause" : "Play"}
            onClick={onTogglePlay}
          />
          <IconButton
            variant="Ghost"
            size="S"
            iconName="skip-forward"
            label="Forward 5 seconds"
            onClick={() => onSeek(currentTime + SKIP_SECONDS)}
          />
          <span className="font-mono text-[0.8125rem] leading-4.5 text-text-primary tabular-nums">
            {formatClock(currentTime)}
          </span>
          <span className="font-mono text-[0.8125rem] leading-4.5 text-text-tertiary tabular-nums">
            / {formatClock(durationSeconds)}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          <IconButton
            variant="Ghost"
            size="S"
            iconName="minus"
            label="Zoom out"
            disabled={timelineZoom <= TIMELINE_ZOOM.min}
            onClick={() =>
              onTimelineZoomChange((z) =>
                Math.max(TIMELINE_ZOOM.min, z - TIMELINE_ZOOM.step),
              )
            }
          />
          <Slider
            value={timelineZoom}
            min={TIMELINE_ZOOM.min}
            max={TIMELINE_ZOOM.max}
            onValueChange={onTimelineZoomChange}
            className="w-27.5"
          />
          <IconButton
            variant="Ghost"
            size="S"
            iconName="plus"
            label="Zoom in"
            disabled={timelineZoom >= TIMELINE_ZOOM.max}
            onClick={() =>
              onTimelineZoomChange((z) =>
                Math.min(TIMELINE_ZOOM.max, z + TIMELINE_ZOOM.step),
              )
            }
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto select-none">
        <div
          className="relative flex min-w-full flex-col gap-1 pr-3"
          style={{
            width: `calc(${(TRACK_LABEL_WIDTH + 12) / 16}rem + (100% - ${(TRACK_LABEL_WIDTH + 12) / 16}rem) * ${zoomFactor})`,
          }}
        >
          <div className="flex h-5 shrink-0 gap-2">
            <div className="sticky left-0 z-20 w-31 shrink-0 bg-surface-1" />
            <div
              onClick={handleRulerClick}
              className="relative min-w-0 flex-1 cursor-pointer"
            >
              {timeTicks.map((t) => (
                <span
                  key={t}
                  className="absolute top-0.5 font-mono text-[0.6875rem] leading-4 whitespace-nowrap text-text-tertiary tabular-nums"
                  style={{ left: `${toTimelinePct(t)}%` }}
                >
                  {formatClock(t)}
                </span>
              ))}
              {looseTransitions.map((tr) => {
                const isSelected =
                  selection?.type === "transition" &&
                  selection.transitionId === tr.id
                const trPct = Math.max(0, Math.min(100, toTimelinePct(tr.time)))
                return (
                  <button
                    key={tr.id}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${transitionLabel(tr.shader)} transition at ${formatClock(tr.time)}`}
                    onClick={(ev) => {
                      ev.stopPropagation()
                      onSelect({ type: "transition", transitionId: tr.id })
                      onSeek(tr.time)
                    }}
                    style={{ left: `${trPct}%` }}
                    className={`absolute top-0 z-10 -translate-x-1/2 cursor-pointer rounded-full border bg-bg-void px-1.5 py-0.5 text-[0.625rem] leading-3 whitespace-nowrap text-text-primary focus-visible:outline-2 focus-visible:outline-border-fire ${isSelected ? "border-text-primary" : "border-border-strong"}`}
                  >
                    {transitionLabel(tr.shader)}
                  </button>
                )
              })}
            </div>
          </div>

          {groupedLaneRows.length === 0 ? (
            <p className="sticky left-0 py-4 pl-3 text-[0.8125rem] leading-4.5 text-text-tertiary">
              No clips yet. Ask Koli to add a scene.
            </p>
          ) : null}

          {groupedLaneRows.map((row) => {
            const isAudio = row.id === "audio"
            return (
              <div
                key={row.id}
                className={`flex shrink-0 items-center gap-2 ${isAudio ? "h-11" : "h-14"}`}
              >
                <div className="sticky left-0 z-20 flex h-full w-31 shrink-0 items-center bg-surface-1 pl-3">
                  <TrackHeader label={row.label} iconName={row.iconName} />
                </div>
                <div
                  onClick={handleRulerClick}
                  className="relative h-full min-w-0 flex-1 cursor-pointer"
                >
                  {row.clips.map((clip) => {
                    const leftPct = Math.max(
                      0,
                      Math.min(100, toTimelinePct(clip.startTime)),
                    )
                    const widthPct = Math.min(
                      100 - leftPct,
                      toTimelinePct(clip.durationSeconds),
                    )
                    const isSelected = selectedClipKey === clip.clipKey
                    const selectClip = () => {
                      onSelect({ type: "clip", clipKey: clip.clipKey })
                      onSeek(clip.startTime)
                    }

                    return (
                      <div
                        key={clip.id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        aria-label={clip.name}
                        onClick={(ev) => {
                          ev.stopPropagation()
                          selectClip()
                        }}
                        onKeyDown={(ev) => {
                          if (ev.key === "Enter" || ev.key === " ") {
                            ev.preventDefault()
                            selectClip()
                          }
                        }}
                        style={{
                          left: `${leftPct}%`,
                          width: `max(1.5rem, calc(${widthPct}% - 0.25rem))`,
                        }}
                        className="absolute inset-y-0 rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-border-fire"
                      >
                        {isAudio ? (
                          <AudioClip
                            type="Music"
                            label={clip.name}
                            className={`size-full ${isSelected ? "ring-2 ring-text-primary ring-inset" : ""}`}
                          />
                        ) : (
                          <Clip
                            name={clip.name}
                            type={mapClipToVisualType(clip.type)}
                            selected={isSelected}
                            showIcon={false}
                            className="size-full"
                          />
                        )}
                      </div>
                    )
                  })}
                  {cuts
                    .filter((cut) =>
                      row.clips.some((c) => c.clipKey === cut.to.clipKey),
                    )
                    .map((cut) => {
                      const transition = transitionAt(transitions, cut.time)
                      const place = `${cut.from.name} to ${cut.to.name}`
                      const shared = {
                        selected:
                          selection?.type === "cut" &&
                          selection.cutId === cut.id,
                        style: { left: `${toTimelinePct(cut.time)}%` },
                        onClick: (ev: React.MouseEvent) => {
                          ev.stopPropagation()
                          onSelect({ type: "cut", cutId: cut.id })
                          onSeek(transitionPreviewTime(transition, cut.time))
                        },
                      }
                      return transition ? (
                        <TransitionClip
                          key={cut.id}
                          {...shared}
                          label={transitionLabel(transition.shader)}
                          iconName={transitionIcon(transition.shader)}
                          length={formatTransitionLength(transition.duration)}
                          aria-label={`${transitionLabel(transition.shader)}, ${place}`}
                          className="absolute top-1/2 z-10 -translate-1/2"
                        />
                      ) : (
                        <CutMarker
                          key={cut.id}
                          {...shared}
                          title="Add a transition"
                          aria-label={`Cut, ${place}`}
                          className="absolute top-1/2 z-10 -translate-1/2"
                        />
                      )
                    })}
                </div>
              </div>
            )
          })}

          <Playhead
            time={formatClock(currentTime)}
            height="100%"
            className="absolute top-0 z-10 -translate-x-1/2"
            style={{
              left: `calc(${TRACK_LABEL_WIDTH / 16}rem + (100% - ${(TRACK_LABEL_WIDTH + 12) / 16}rem) * ${playheadPct / 100})`,
            }}
          />
        </div>
      </div>
    </section>
  )
}
