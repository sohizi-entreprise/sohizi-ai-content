import { Icon, MenuField, SettingRow, Toggle, cn } from "@sohizi/ui-v2"
import {
  TRANSITION_DIRECTIONS,
  TRANSITION_KINDS,
  TRANSITION_LENGTH,
  formatTransitionLength,
  hasDirection,
  setTransitionAt,
  setTransitionOnEveryCut,
  transitionKind,
  transitionLabel,
} from "../model/cut-transitions"
import { RangeSetting } from "./setting-controls"
import { SettingsGroup, SettingsPanelFrame } from "./settings-panel-frame"
import type { TimelineCut, TransitionKind } from "../model/cut-transitions"
import type { EditComposition } from "../model/use-composition-edits"
import type { HfShaderTransition, HfVideoClip } from "@/shared/api"
import { formatClock } from "@/shared/lib"

const TRANSITION_BADGE = {
  label: "Transition",
  iconName: "blend",
  className: "bg-surface-4 text-text-primary",
} as const

const CUT_BADGE = {
  ...TRANSITION_BADGE,
  label: "Cut",
  iconName: "cut",
} as const

export function TransitionSettingsPanel({
  cut,
  transition,
  cuts,
  isStreaming,
  saveFailed,
  onEditComposition,
  onSuggest,
  onClose,
}: {
  /** Missing when the transition no longer sits on a cut. */
  cut: TimelineCut | null
  transition: HfShaderTransition | null
  cuts: ReadonlyArray<TimelineCut>
  isStreaming: boolean
  saveFailed: boolean
  onEditComposition: EditComposition
  onSuggest: () => void
  onClose: () => void
}) {
  const time = cut?.time ?? transition?.time ?? 0
  const kind = transitionKind(transition)
  const change = (fields: Parameters<typeof setTransitionAt>[2]) =>
    onEditComposition(({ transitions }) => ({
      transitions: setTransitionAt(transitions, time, fields),
    }))

  const longest = Math.max(
    TRANSITION_LENGTH.min,
    Math.min(
      TRANSITION_LENGTH.max,
      cut?.to.durationSeconds ?? TRANSITION_LENGTH.max,
    ),
  )
  const action = transition
    ? cuts.length > 1
      ? {
          label: "Use on every cut",
          onClick: () =>
            onEditComposition(({ transitions }) => ({
              transitions: setTransitionOnEveryCut(
                transitions,
                cuts,
                transition,
              ),
            })),
        }
      : undefined
    : {
        label: "Suggest a transition",
        disabled: isStreaming,
        onClick: onSuggest,
      }

  return (
    <SettingsPanelFrame
      title={
        cut
          ? `${cut.from.name} to ${cut.to.name}`
          : transitionLabel(transition?.shader ?? "fade")
      }
      time={`at ${formatClock(time)}`}
      badge={transition ? TRANSITION_BADGE : CUT_BADGE}
      saveFailed={saveFailed}
      action={action}
      onClose={onClose}
    >
      {cut ? <CutPreview cut={cut} transition={transition} /> : null}

      <SettingsGroup label="Kind">
        <div className="grid grid-cols-3 gap-2">
          {TRANSITION_KINDS.map((option) => {
            const selected = option.value === kind
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => change({ kind: option.value })}
                className={cn(
                  "flex h-13 cursor-pointer flex-col items-center justify-center gap-1 rounded-sm border text-[0.75rem] leading-4 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire",
                  selected
                    ? "border-border-fire bg-surface-fire text-text-primary"
                    : "border-border-subtle bg-surface-2 text-text-secondary hover:border-border-strong hover:text-text-primary",
                )}
              >
                <Icon name={option.iconName} size={16} />
                {option.label}
              </button>
            )
          })}
        </div>
      </SettingsGroup>

      {transition ? (
        <>
          {kind === null ? (
            <p className="text-[0.8125rem] leading-4.5 text-text-tertiary">
              This cut uses the {transitionLabel(transition.shader)} effect.
              Pick a kind to replace it.
            </p>
          ) : null}
          <RangeSetting
            label="Length"
            value={Math.min(longest, transition.duration)}
            min={TRANSITION_LENGTH.min}
            max={longest}
            step={TRANSITION_LENGTH.step}
            formatValue={formatTransitionLength}
            onCommit={(duration) => change({ duration })}
          />
          {hasDirection(transition.shader) ? (
            <SettingRow label="Direction">
              <MenuField
                label="Direction"
                value={transition.direction ?? "left-to-right"}
                options={TRANSITION_DIRECTIONS}
                onValueChange={(direction) => change({ direction })}
              />
            </SettingRow>
          ) : null}
          {kind !== null ? (
            <SettingRow label="Blend the sound too">
              <Toggle
                aria-label="Blend the sound too"
                checked={transition.blendAudio === true}
                onCheckedChange={(blendAudio) => change({ blendAudio })}
              />
            </SettingRow>
          ) : null}
        </>
      ) : (
        <p className="text-[0.8125rem] leading-4.5 text-text-tertiary">
          One clip changes straight to the next. Pick a kind to add a
          transition.
        </p>
      )}
    </SettingsPanelFrame>
  )
}

const MIX_STYLES: Record<Exclude<TransitionKind, "cut">, string> = {
  dissolve: "opacity-50",
  fade: "opacity-15",
  wipe: "[clip-path:inset(0_50%_0_0)]",
  slide: "translate-x-1/2",
  zoom: "scale-75 opacity-60",
}

function CutPreview({
  cut,
  transition,
}: {
  cut: TimelineCut
  transition: HfShaderTransition | null
}) {
  const kind = transitionKind(transition)
  return (
    <div aria-hidden className="flex h-18 shrink-0 gap-1.5">
      <ClipPicture clip={cut.from} className="min-w-0 flex-1" />
      {transition ? (
        <div className="relative w-26 shrink-0 overflow-hidden rounded-xs border border-text-primary bg-bg-void">
          <ClipPicture
            clip={cut.from}
            className={cn("absolute inset-0", kind === "fade" && "opacity-15")}
          />
          <ClipPicture
            clip={cut.to}
            className={cn(
              "absolute inset-0",
              kind && kind !== "cut" ? MIX_STYLES[kind] : "opacity-50",
            )}
          />
        </div>
      ) : null}
      <ClipPicture clip={cut.to} className="min-w-0 flex-1" />
    </div>
  )
}

function ClipPicture({
  clip,
  className,
}: {
  clip: HfVideoClip
  className?: string
}) {
  const src = typeof clip.spec.src === "string" ? clip.spec.src : null
  const frame = cn("overflow-hidden rounded-xs", className)
  if (src && clip.type === "image") {
    return (
      <div className={frame}>
        <img src={src} alt="" className="size-full object-cover" />
      </div>
    )
  }
  if (src && clip.type === "video") {
    return (
      <div className={frame}>
        <video
          src={src}
          muted
          playsInline
          preload="metadata"
          className="size-full object-cover"
        />
      </div>
    )
  }
  return (
    <div
      className={cn(
        "flex items-center justify-center bg-visual-motion-bg text-visual-motion",
        frame,
      )}
    >
      <Icon
        name={clip.type === "three-scene" ? "layers" : "shapes"}
        size={16}
      />
    </div>
  )
}
