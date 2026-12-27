import { MenuField, SettingRow, Toggle } from "@sohizi/ui-v2"
import {
  FITS,
  MEDIA_ENTRANCES,
  MEDIA_EXITS,
  MOTION_ENTRANCES,
  MOVEMENTS,
  PACES,
} from "../model/clip-setting-options"
import {
  findClipVariables,
  readColors,
  readElements,
  readEntrance,
  readMarkupWords,
  readNumber,
  readPace,
  readPreset,
  readString,
  replaceColor,
  setEntrance,
  setMarkupWords,
  setPace,
  toHexColor,
  updateElement,
} from "../model/clip-settings"
import {
  ColorSetting,
  NumberSetting,
  RangeSetting,
  WordsSetting,
} from "./setting-controls"
import { SettingsGroup, SettingsPanelFrame } from "./settings-panel-frame"
import type { EditClip, EditComposition } from "../model/use-composition-edits"
import type { IconName } from "@sohizi/ui-v2"
import type {
  HfClipType,
  HfComposition,
  HfCompositionVariable,
  HfVideoClip,
} from "@/shared/api"
import { formatClock } from "@/shared/lib"

type VariableValue = string | number | boolean

const CLIP_BADGES: Record<
  HfClipType,
  { label: string; iconName: IconName; className: string }
> = {
  video: {
    label: "Video",
    iconName: "clapperboard",
    className: "bg-visual-video-bg text-visual-video",
  },
  image: {
    label: "Still",
    iconName: "image",
    className: "bg-visual-still-bg text-visual-still",
  },
  "motion-graphic": {
    label: "Motion graphic",
    iconName: "shapes",
    className: "bg-visual-motion-bg text-visual-motion",
  },
  "registry-block": {
    label: "Motion graphic",
    iconName: "shapes",
    className: "bg-visual-motion-bg text-visual-motion",
  },
  "three-scene": {
    label: "3D",
    iconName: "layers",
    className: "bg-visual-stock-bg text-visual-stock",
  },
  audio: {
    label: "Sound",
    iconName: "music",
    className: "bg-track-music-bg text-track-music",
  },
}

const formatPercent = (value: number) => `${Math.round(value)}%`
const formatSeconds = (value: number) => `${Number(value.toFixed(1))}s`

/** An older preset the menu doesn't list still shows as the current choice. */
function withCurrent(
  options: ReadonlyArray<{ value: string; label: string }>,
  value: string,
) {
  return options.some((option) => option.value === value)
    ? options
    : [{ value, label: value.replace(/-/g, " ") }, ...options]
}

export function ClipSettingsPanel({
  clip,
  composition,
  isStreaming,
  saveFailed,
  onEditClip,
  onEditComposition,
  onMakeAgain,
  onClose,
}: {
  clip: HfVideoClip
  composition: HfComposition
  isStreaming: boolean
  saveFailed: boolean
  onEditClip: EditClip
  onEditComposition: EditComposition
  onMakeAgain: () => void
  onClose: () => void
}) {
  const patchSpec = (
    build: (spec: HfVideoClip["spec"]) => Record<string, unknown>,
  ) => onEditClip(clip.clipKey, (current) => build(current.spec))
  const setVariable = (id: string, value: VariableValue) =>
    onEditComposition(() => ({ variableValues: { [id]: value } }))

  const isDrawn = clip.type !== "video" && clip.type !== "image"
  const colors = isDrawn && clip.type !== "audio" ? readColors(clip.spec) : []
  const variables = findClipVariables(clip, composition.variables)

  return (
    <SettingsPanelFrame
      title={clip.name}
      time={`${formatClock(clip.startTime)} to ${formatClock(clip.startTime + clip.durationSeconds)}`}
      badge={CLIP_BADGES[clip.type]}
      saveFailed={saveFailed}
      action={{
        label: "Make again",
        disabled: isStreaming,
        onClick: onMakeAgain,
      }}
      onClose={onClose}
    >
      <ClipWords
        clip={clip}
        composition={composition}
        patchSpec={patchSpec}
        setVariable={setVariable}
      />

      {clip.type === "motion-graphic" ? (
        <MotionSettings clip={clip} patchSpec={patchSpec} />
      ) : null}

      {clip.type === "registry-block"
        ? Object.entries(
            (clip.spec.variableValues ?? {}) as Record<string, VariableValue>,
          ).map(([key, value]) => (
            <VariableSetting
              key={key}
              variable={{
                id: key,
                label: key.replace(/[-_]/g, " "),
                type:
                  typeof value === "string"
                    ? toHexColor(value)
                      ? "color"
                      : "string"
                    : typeof value === "number"
                      ? "number"
                      : "boolean",
                default: value,
              }}
              value={value}
              onChange={(next) =>
                patchSpec(() => ({ variableValues: { [key]: next } }))
              }
            />
          ))
        : null}

      {variables.map((variable) => (
        <VariableSetting
          key={variable.id}
          variable={variable}
          value={composition.variableValues[variable.id] ?? variable.default}
          onChange={(value) => setVariable(variable.id, value)}
        />
      ))}

      {colors.length > 0 ? (
        <SettingRow label="Colours">
          <div className="flex max-w-45 flex-wrap justify-end gap-2">
            {colors.map((color, index) => (
              // By position, so the picker stays open while its colour changes.
              <ColorSetting
                key={index}
                label={`Colour ${index + 1}`}
                value={color}
                onCommit={(next) =>
                  patchSpec((spec) => replaceColor(spec, color, next))
                }
              />
            ))}
          </div>
        </SettingRow>
      ) : null}

      {clip.type === "video" || clip.type === "image" ? (
        <PictureSettings clip={clip} patchSpec={patchSpec} />
      ) : null}
      {clip.type === "video" || clip.type === "audio" ? (
        <SoundSettings clip={clip} patchSpec={patchSpec} />
      ) : null}
    </SettingsPanelFrame>
  )
}

type PatchSpec = (
  build: (spec: HfVideoClip["spec"]) => Record<string, unknown>,
) => void

function ClipWords({
  clip,
  composition,
  patchSpec,
  setVariable,
}: {
  clip: HfVideoClip
  composition: HfComposition
  patchSpec: PatchSpec
  setVariable: (id: string, value: VariableValue) => void
}) {
  const fields: Array<React.ReactNode> = []

  for (const element of readElements(clip.spec)) {
    const variable = composition.variables.find(
      (item) => item.id === element.variableId,
    )
    const current = element.variableId
      ? (composition.variableValues as Partial<Record<string, VariableValue>>)[
          element.variableId
        ]
      : undefined
    const words = current ?? element.text ?? variable?.default

    if (words !== undefined && !element.counter) {
      const position = fields.length + 1
      fields.push(
        <WordsSetting
          key={element.id}
          label={`Words ${position}`}
          value={String(words)}
          onCommit={(text) => {
            if (element.variableId) {
              setVariable(element.variableId, text)
            } else {
              patchSpec((spec) =>
                updateElement(spec, element.id, (el) => ({ ...el, text })),
              )
            }
          }}
        >
          <ColorSetting
            label={`Colour of words ${position}`}
            value={
              toHexColor(element.style?.color ?? "") ??
              toHexColor(composition.styleTokens?.textColor ?? "") ??
              "#ffffff"
            }
            onCommit={(color) =>
              patchSpec((spec) =>
                updateElement(spec, element.id, (el) => ({
                  ...el,
                  style: { ...el.style, color },
                })),
              )
            }
          />
        </WordsSetting>,
      )
    }

    if (element.counter) {
      fields.push(
        <NumberSetting
          key={`${element.id}-counter`}
          label="Counts to"
          value={element.counter.to}
          onCommit={(to) =>
            patchSpec((spec) =>
              updateElement(spec, element.id, (el) =>
                el.counter ? { ...el, counter: { ...el.counter, to } } : el,
              ),
            )
          }
        />,
      )
    }

    readMarkupWords(element.svgContent ?? "").forEach((text, index) => {
      fields.push(
        <WordsSetting
          key={`${element.id}-svg-${index}`}
          label={`Words ${fields.length + 1}`}
          value={text}
          onCommit={(next) =>
            patchSpec((spec) =>
              updateElement(spec, element.id, (el) => ({
                ...el,
                svgContent: setMarkupWords(el.svgContent ?? "", index, next),
              })),
            )
          }
        />,
      )
    })
  }

  const fragment = clip.spec.customFragment as { html?: string } | undefined
  readMarkupWords(fragment?.html ?? "").forEach((text, index) => {
    fields.push(
      <WordsSetting
        key={`fragment-${index}`}
        label={`Words ${fields.length + 1}`}
        value={text}
        onCommit={(next) =>
          patchSpec((spec) => {
            const current = spec.customFragment as { html: string }
            return {
              customFragment: {
                html: setMarkupWords(current.html, index, next),
              },
            }
          })
        }
      />,
    )
  })

  readMarkupWords(readString(clip.spec, "htmlTemplate", "")).forEach(
    (text, index) => {
      fields.push(
        <WordsSetting
          key={`template-${index}`}
          label={`Words ${fields.length + 1}`}
          value={text}
          onCommit={(next) =>
            patchSpec((spec) => ({
              htmlTemplate: setMarkupWords(
                readString(spec, "htmlTemplate", ""),
                index,
                next,
              ),
            }))
          }
        />,
      )
    },
  )

  return fields.length > 0 ? (
    <SettingsGroup label="Words on screen">{fields}</SettingsGroup>
  ) : null
}

function MotionSettings({
  clip,
  patchSpec,
}: {
  clip: HfVideoClip
  patchSpec: PatchSpec
}) {
  if (readElements(clip.spec).length === 0) return null
  const entrance = readEntrance(clip.spec)
  return (
    <>
      <SettingRow label="Pace">
        <MenuField
          label="Pace"
          value={readPace(clip.spec)}
          options={PACES}
          onValueChange={(pace) => patchSpec((spec) => setPace(spec, pace))}
        />
      </SettingRow>
      <SettingRow label="Comes in">
        <MenuField
          label="Comes in"
          value={entrance}
          options={withCurrent(MOTION_ENTRANCES, entrance)}
          onValueChange={(preset) =>
            patchSpec((spec) => setEntrance(spec, preset))
          }
        />
      </SettingRow>
    </>
  )
}

function PictureSettings({
  clip,
  patchSpec,
}: {
  clip: HfVideoClip
  patchSpec: PatchSpec
}) {
  const { spec } = clip
  return (
    <>
      <SettingRow label="Framing">
        <MenuField
          label="Framing"
          value={readString(spec, "fit", "cover")}
          options={FITS}
          onValueChange={(fit) => patchSpec(() => ({ fit }))}
        />
      </SettingRow>
      {clip.type === "image" ? (
        <SettingRow label="Movement">
          <MenuField
            label="Movement"
            value={readString(spec, "kenBurns", "none")}
            options={MOVEMENTS}
            onValueChange={(kenBurns) => patchSpec(() => ({ kenBurns }))}
          />
        </SettingRow>
      ) : (
        <NumberSetting
          label="Starts from (seconds)"
          value={readNumber(spec, "mediaStart", 0)}
          min={0}
          step={0.1}
          onCommit={(mediaStart) => patchSpec(() => ({ mediaStart }))}
        />
      )}
      <SettingRow label="Comes in">
        <MenuField
          label="Comes in"
          value={readPreset(spec, "enter")}
          options={MEDIA_ENTRANCES}
          onValueChange={(preset) => patchSpec(() => ({ enter: { preset } }))}
        />
      </SettingRow>
      <SettingRow label="Goes out">
        <MenuField
          label="Goes out"
          value={readPreset(spec, "exit")}
          options={MEDIA_EXITS}
          onValueChange={(preset) => patchSpec(() => ({ exit: { preset } }))}
        />
      </SettingRow>
      <RangeSetting
        label="Opacity"
        value={readNumber(spec, "opacity", 1) * 100}
        min={0}
        max={100}
        step={1}
        formatValue={formatPercent}
        onCommit={(percent) => patchSpec(() => ({ opacity: percent / 100 }))}
      />
    </>
  )
}

function SoundSettings({
  clip,
  patchSpec,
}: {
  clip: HfVideoClip
  patchSpec: PatchSpec
}) {
  const { spec } = clip
  const isVideo = clip.type === "video"
  const hasSound = !isVideo || spec.hasAudio === true
  const longestFade = Math.max(0.5, Math.min(5, clip.durationSeconds / 2))

  return (
    <>
      {isVideo ? (
        <SettingRow label="Sound from the clip">
          <Toggle
            aria-label="Sound from the clip"
            checked={hasSound}
            onCheckedChange={(hasAudio) => patchSpec(() => ({ hasAudio }))}
          />
        </SettingRow>
      ) : null}
      {hasSound ? (
        <>
          <RangeSetting
            label="Volume"
            value={Math.min(100, readNumber(spec, "volume", 1) * 100)}
            min={0}
            max={100}
            step={1}
            formatValue={formatPercent}
            onCommit={(percent) => patchSpec(() => ({ volume: percent / 100 }))}
          />
          <RangeSetting
            label="Fade in"
            value={readNumber(spec, "fadeIn", 0)}
            min={0}
            max={longestFade}
            step={0.1}
            formatValue={formatSeconds}
            onCommit={(fadeIn) => patchSpec(() => ({ fadeIn }))}
          />
          <RangeSetting
            label="Fade out"
            value={readNumber(spec, "fadeOut", 0)}
            min={0}
            max={longestFade}
            step={0.1}
            formatValue={formatSeconds}
            onCommit={(fadeOut) => patchSpec(() => ({ fadeOut }))}
          />
        </>
      ) : null}
    </>
  )
}

function VariableSetting({
  variable,
  value,
  onChange,
}: {
  variable: HfCompositionVariable
  value: VariableValue
  onChange: (value: VariableValue) => void
}) {
  const { label, type } = variable
  if (type === "boolean") {
    return (
      <SettingRow label={label}>
        <Toggle
          aria-label={label}
          checked={value === true}
          onCheckedChange={onChange}
        />
      </SettingRow>
    )
  }
  if (type === "color") {
    return (
      <SettingRow label={label}>
        <ColorSetting
          label={label}
          value={toHexColor(String(value)) ?? "#ffffff"}
          onCommit={onChange}
        />
      </SettingRow>
    )
  }
  if (type === "number") {
    return (
      <NumberSetting
        label={label}
        value={Number(value)}
        min={variable.min}
        max={variable.max}
        step={variable.step}
        onCommit={onChange}
      />
    )
  }
  if (type === "enum") {
    return (
      <SettingRow label={label}>
        <MenuField
          label={label}
          value={String(value)}
          options={withCurrent(variable.options ?? [], String(value))}
          onValueChange={onChange}
        />
      </SettingRow>
    )
  }
  return (
    <SettingsGroup label={label}>
      <WordsSetting label={label} value={String(value)} onCommit={onChange} />
    </SettingsGroup>
  )
}
