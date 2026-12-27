import type {
  HfAudioMap,
  HfTranscript,
  MediaProbe,
  StyleMeasurements,
  VideoRangeMeasurements,
} from "../model"
import type { OverviewDraft, PartDraft, ShotDraft } from "./drafts"
import type { NumberedLine, NumberedShot } from "./measure"
import type {
  BlueprintEvent,
  BlueprintLayer,
  BlueprintScene,
  BlueprintShot,
  StyleBlueprint,
} from "./types"

const MOVE = /^[a-z_]+(\+[a-z_]+)*(:(slow|med|fast|[0-9.]+>[0-9.]+))?$/
const TIMED = /^[a-z_]+(:[0-9.]+)?$/
const HEX = /^#[0-9A-Fa-f]{6}$/
const DEFAULT_TRANSITION_SECONDS = 0.4

export type AssembleInput = {
  id: string
  url: string
  probe: MediaProbe
  shots: NumberedShot[]
  lines: NumberedLine[]
  fades: VideoRangeMeasurements["fades"]
  measurements: StyleMeasurements
  audio: HfAudioMap | null
  transcript: HfTranscript | null
  overview: OverviewDraft
  parts: PartDraft[]
}

/** Blueprint ids allow only lowercase letters, digits and underscores. */
export function toBlueprintId(value: string): string {
  const id = value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
  if (!id) return ""
  return /^[a-z]/.test(id) ? id : `x_${id}`
}

const matching = (pattern: RegExp, value: string) => {
  const text = value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
  return pattern.test(text) ? text : undefined
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const round = (value: number) => Math.round(value * 1000) / 1000

/** Drops empty text, empty lists and undefined, which the schema has no use for. */
function compact<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(
      ([, entry]) =>
        entry !== undefined &&
        entry !== "" &&
        !(Array.isArray(entry) && entry.length === 0),
    ),
  ) as T
}

function byId<T extends { id: string }, R>(
  items: readonly T[],
  build: (item: T) => R,
): Record<string, R> {
  const result: Record<string, R> = {}
  for (const item of items) {
    const id = toBlueprintId(item.id)
    if (id && !(id in result)) result[id] = build(item)
  }
  return result
}

/** The model names the transition; a measured dip supplies its length. */
function transitionIn(
  shot: NumberedShot,
  draft: ShotDraft | undefined,
  fades: AssembleInput["fades"],
): string | undefined {
  const fade = fades.find(
    (item) => item.end >= shot.start - 0.5 && item.start <= shot.start + 0.5,
  )
  if (fade) {
    const seconds = Math.max(0.1, round(fade.end - fade.start))
    return `fade_${fade.kind}:${seconds}`
  }
  const kind = draft?.transition ?? "cut"
  // A fade the frames do not show did not happen.
  if (kind === "cut" || kind.startsWith("fade_")) return "cut"
  return `${kind}:${DEFAULT_TRANSITION_SECONDS}`
}

function buildLayer(
  shotId: string,
  index: number,
  draft: ShotDraft["overlays"][number],
  fontIds: ReadonlySet<string>,
): BlueprintLayer {
  const font = toBlueprintId(draft.font)
  return compact<BlueprintLayer>({
    id: `${shotId}_l${index + 1}`,
    make: draft.make,
    desc: draft.desc,
    text: draft.text,
    font: fontIds.has(font) ? font : undefined,
    color: HEX.test(draft.color) ? draft.color.toUpperCase() : undefined,
    rect:
      draft.rect.length === 4 && draft.rect.every(Number.isFinite)
        ? draft.rect.map((value) => round(clamp01(value)))
        : undefined,
    enter: matching(TIMED, draft.enter),
    exit: matching(TIMED, draft.exit),
  })
}

function buildShot(
  shot: NumberedShot,
  draft: ShotDraft | undefined,
  fades: AssembleInput["fades"],
  knownIds: ReadonlySet<string>,
  fontIds: ReadonlySet<string>,
): BlueprintShot {
  const measured = {
    id: shot.id,
    end: shot.end,
    in: transitionIn(shot, draft, fades),
    src: { t: [shot.start, shot.end], kf: shot.keyframes },
  }
  // An undescribed shot keeps its timing, marked as a guess.
  if (!draft) return { ...measured, make: "stock_video", conf: 0 }
  return compact<BlueprintShot>({
    ...measured,
    make: draft.make,
    desc: draft.desc,
    cam: compact({
      size: draft.size,
      angle: draft.angle,
      move: matching(MOVE, draft.move),
      dof: draft.dof,
      light: draft.light,
    }),
    shows: [...new Set(draft.shows.map(toBlueprintId))].filter((id) =>
      knownIds.has(id),
    ),
    tags: draft.tags,
    still: draft.still === "none" ? undefined : draft.still,
    over: draft.overlays.map((layer, index) =>
      buildLayer(shot.id, index, layer, fontIds),
    ),
    conf: round(clamp01(draft.confidence)),
  })
}

/** Scenes are named by their first shot, so they always cover every shot. */
function groupShotsIntoScenes(
  shots: NumberedShot[],
  scenes: OverviewDraft["scenes"],
): Array<{ draft: OverviewDraft["scenes"][number]; shots: NumberedShot[] }> {
  const indexOf = new Map(shots.map((shot, index) => [shot.id, index]))
  const starts = scenes
    .flatMap((draft) => {
      const index = indexOf.get(draft.firstShot)
      return index === undefined ? [] : [{ draft, index }]
    })
    .sort((a, b) => a.index - b.index)
    .filter((start, i, all) => i === 0 || start.index !== all[i - 1]!.index)
  if (starts.length === 0) {
    const draft = {
      firstShot: shots[0]!.id,
      intent: "",
      place: "",
      time: "",
      ambience: "",
    }
    return [{ draft, shots }]
  }
  starts[0]!.index = 0
  return starts.map((start, i) => ({
    draft: start.draft,
    shots: shots.slice(start.index, starts[i + 1]?.index ?? shots.length),
  }))
}

export function assembleBlueprint(input: AssembleInput): StyleBlueprint {
  const { overview, shots, lines, probe } = input
  const shotDrafts = new Map(
    input.parts.flatMap((part) => part.shots.map((shot) => [shot.shot, shot])),
  )
  const lineDrafts = new Map(
    input.parts.flatMap((part) => part.lines.map((line) => [line.line, line])),
  )

  const chars: NonNullable<StyleBlueprint["chars"]> = byId(
    overview.characters,
    (item) =>
      compact({
        name: item.name,
        desc: item.onScreen ? item.desc : undefined,
        voice: item.voice,
      }),
  )
  const places = byId(overview.places, ({ name, desc }) =>
    compact({ name, desc }),
  )
  const props = byId(overview.props, ({ name, desc }) =>
    compact({ name, desc }),
  )
  const fonts = byId(overview.fonts, (font) => ({
    family: font.family,
    weight: Math.round(font.weight),
    case: font.case,
  }))
  const speakerOf = (line: NumberedLine): string => {
    const id = toBlueprintId(lineDrafts.get(line.id)?.who ?? "")
    if (id in chars) return id
    chars.narrator ??= { name: "Narrator" }
    return "narrator"
  }

  const knownIds = new Set(
    [chars, places, props].flatMap((group) => Object.keys(group)),
  )
  const fontIds = new Set(Object.keys(fonts))
  const lineBelongsTo = (line: NumberedLine, scene: NumberedShot[]) =>
    line.start < scene.at(-1)!.end &&
    (line.start >= scene[0]!.start || scene[0] === shots[0])

  const scenes = groupShotsIntoScenes(shots, overview.scenes).map(
    ({ draft, shots: sceneShots }, index): BlueprintScene => {
      const isLast = sceneShots.at(-1) === shots.at(-1)
      const spoken = lines
        .filter(
          (line) =>
            lineBelongsTo(line, sceneShots) ||
            (isLast && line.start >= sceneShots.at(-1)!.end),
        )
        .map((line): BlueprintEvent => {
          const delivery = lineDrafts.get(line.id)
          return compact<BlueprintEvent>({
            id: line.id,
            who: speakerOf(line),
            line: line.text,
            how: delivery?.how,
            off: delivery && !delivery.speakerVisible ? true : undefined,
            at: line.start,
            src: [line.start, line.end],
          })
        })
      const seen = sceneShots.flatMap((shot): BlueprintEvent[] => {
        const item = shotDrafts.get(shot.id)
        return [
          ...(item?.actions ?? [])
            .filter(Boolean)
            .map((act) => ({ act, at: shot.start })),
          ...(item?.sounds ?? [])
            .filter(Boolean)
            .map((sfx) => ({ sfx, at: shot.start })),
        ]
      })
      const place = toBlueprintId(draft.place)
      return {
        ...compact({
          id: `sc_${String(index + 1).padStart(2, "0")}`,
          intent: draft.intent,
          at: place in places ? place : undefined,
          time: draft.time,
          amb: draft.ambience,
        }),
        events: [...spoken, ...seen].sort(
          (a, b) => Number(a.at) - Number(b.at),
        ),
        shots: sceneShots.map((shot) =>
          buildShot(
            shot,
            shotDrafts.get(shot.id),
            input.fades,
            knownIds,
            fontIds,
          ),
        ),
      }
    },
  )

  const { measurements } = input
  const undescribed = shots.filter((shot) => !shotDrafts.has(shot.id))
  const unknowns = [
    ...overview.unknowns.filter(Boolean).map((q) => ({ at: "video", q })),
    ...undescribed.map((shot) => ({
      at: shot.id,
      q: "The analysis did not describe this shot.",
    })),
  ]

  return {
    vbp: "4.0",
    meta: compact({
      id: `style_${toBlueprintId(input.id)}`,
      title: overview.title,
      type: overview.type,
      lang: input.transcript?.language ?? undefined,
      canvas: [probe.width ?? 1920, probe.height ?? 1080, probe.fps ?? 30] as [
        number,
        number,
        number,
      ],
      target_dur: probe.duration,
    }),
    origin: {
      mode: "analyzed",
      source: {
        uri: input.url,
        dur: probe.duration,
        rights: "reference_only",
      },
    },
    style: compact({
      look: overview.look || "Not described",
      palette: measurements.palette.map((color) => color.hex),
      avoid: overview.avoid.filter(Boolean),
      fonts: Object.keys(fonts).length > 0 ? fonts : undefined,
      ease: overview.ease,
    }),
    ...(Object.keys(chars).length > 0 ? { chars } : {}),
    ...(Object.keys(places).length > 0 ? { places } : {}),
    ...(Object.keys(props).length > 0 ? { props } : {}),
    scenes,
    ...(overview.music.present || input.audio?.hasMusicalBeat
      ? {
          music: [
            compact({
              id: "mus_01",
              make: "stock" as const,
              desc: overview.music.desc,
              tags: overview.music.tags,
              bpm: measurements.bpm ?? undefined,
              meter: measurements.meter ?? undefined,
              in: 0,
              out: probe.duration,
            }),
          ],
        }
      : {}),
    ...(unknowns.length > 0 ? { unknowns } : {}),
  }
}
