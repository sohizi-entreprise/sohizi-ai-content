import { describe, expect, it } from "bun:test"
import { buildAudioMap, hasMusicalBeat } from "./audio-map"
import { joinTranscripts } from "./transcript"
import {
  pointsOnTimeline,
  spanOnTimeline,
  toSourceTime,
  toTimelineTime,
} from "./clip-time"
import { assembleBlueprint, toBlueprintId } from "./style/assemble"
import type { AssembleInput } from "./style/assemble"
import {
  cutRhythm,
  groupLines,
  mergePalette,
  mergeRangeShots,
  splitRanges,
} from "./style/measure"
import { within } from "./style/pipeline"
import { compileBlueprintToMarkdown } from "./style/to-markdown"
import { findBlueprintProblems } from "./style/validate"
import type { AudioMeasurements } from "./model"

const shot = (start: number, end: number, startsWithCut = true) => ({
  start,
  end,
  startsWithCut,
  motion: 2,
  keyframes: [start + 0.1],
  palette: [{ hex: "#102030", weight: 1 }],
})

const audio: AudioMeasurements = {
  duration: 10,
  beats: [0, 0.5, 1, 1.5, 2],
  downbeats: [0, 2],
  beatStrengths: [1, 0.5, 0.7, 0.5, 1],
  bpm: 120,
  meter: 4,
  beatRegularity: 1,
  onsets: [],
  sections: [],
  silences: [],
  loudness: { integratedLufs: -14, truePeakDb: -1, rangeLu: 5 },
  waveformPeaks: [],
  chunks: [],
}

describe("clip time", () => {
  const trimmed = { startTime: 10, durationSeconds: 5, mediaStart: 3 }

  it("accounts for the clip's start and trim", () => {
    expect(toTimelineTime(trimmed, 4)).toBe(11)
    expect(toSourceTime(trimmed, 11)).toBe(4)
  })

  it("follows a speed ramp in both directions", () => {
    const double = { ...trimmed, speedRamp: [{ t: 0, v: 2 }] }
    expect(toTimelineTime(double, 7)).toBe(12)
    const ramp = {
      ...trimmed,
      speedRamp: [
        { t: 0, v: 1 },
        { t: 4, v: 2 },
      ],
    }
    expect(toTimelineTime(ramp, toSourceTime(ramp, 13.2))).toBeCloseTo(13.2, 2)
  })

  it("drops what the clip or window does not play", () => {
    const all = { start: 0, end: 100 }
    expect(pointsOnTimeline(trimmed, [1, 3, 7.9, 8], all)).toEqual([
      { index: 1, time: 10 },
      { index: 2, time: 14.9 },
    ])
    expect(spanOnTimeline(trimmed, { start: 0, end: 4 }, all)).toEqual({
      start: 10,
      end: 11,
    })
    expect(spanOnTimeline(trimmed, { start: 0, end: 2 }, all)).toBeNull()
  })
})

describe("audio map", () => {
  it("joins chunk transcripts using their offsets", () => {
    const transcript = joinTranscripts([
      {
        start: 0,
        language: null,
        words: [{ word: " Hi", start: 1, end: 1.2 }],
      },
      {
        start: 600,
        language: "en",
        words: [{ word: "again", start: 0.5, end: 1 }],
      },
    ])
    expect(transcript.words).toEqual([
      { word: "Hi", start: 1, end: 1.2 },
      { word: "again", start: 600.5, end: 601 },
    ])
    expect(transcript.language).toBe("en")
  })

  // Figures from the real analyzer: speech usually gives no beats at all, and
  // a drum loop is mostly silence between hits.
  it("tells sparse drums from the uneven rhythm of speech", () => {
    const gappy = { ...audio, silences: [[2, 6]] as Array<[number, number]> }
    expect(hasMusicalBeat({ ...gappy, beatRegularity: 1 })).toBe(true)
    expect(hasMusicalBeat({ ...gappy, beatRegularity: 0.6 })).toBe(false)
    expect(hasMusicalBeat({ ...audio, beatRegularity: 0.6 })).toBe(true)
    expect(hasMusicalBeat({ ...audio, beats: [] })).toBe(false)
  })

  it("drops the beats of speech and keeps the chunks to transcribe", () => {
    const chunks = [{ url: "https://cdn.test/a.mp3", start: 0, duration: 8 }]
    const voice = buildAudioMap(
      { ...audio, silences: [[2, 6]], beatRegularity: 0.6 },
      chunks,
    )
    expect(voice.beats).toEqual([])
    expect(voice.bpm).toBeNull()
    expect(voice.chunks).toEqual(chunks)
  })
})

describe("style measuring", () => {
  it("splits long videos into at most four ranges that touch", () => {
    expect(splitRanges(60)).toEqual([{ start: 0, end: 60 }])
    const ranges = splitRanges(1200)
    expect(ranges).toHaveLength(4)
    expect(ranges[0]!.end).toBe(ranges[1]!.start)
    expect(ranges.at(-1)!.end).toBe(1200)
  })

  it("rejoins a shot that crosses a range edge", () => {
    const merged = mergeRangeShots([
      { start: 10, shots: [shot(10, 12, false), shot(12, 15)] },
      { start: 0, shots: [shot(0, 7), shot(7, 10)] },
    ])
    expect(merged.map(({ id, start, end }) => [id, start, end])).toEqual([
      ["s001", 0, 7],
      ["s002", 7, 12],
      ["s003", 12, 15],
    ])
    expect(merged[1]!.keyframes).toEqual([7.1, 10.1])
  })

  it("breaks lines at pauses and sentence ends", () => {
    const lines = groupLines([
      { word: "One.", start: 0, end: 0.4 },
      { word: "Two", start: 0.5, end: 0.8 },
      { word: "three", start: 0.9, end: 1.2 },
      { word: "four", start: 3, end: 3.3 },
    ])
    expect(lines.map((line) => line.text)).toEqual([
      "One.",
      "Two three",
      "four",
    ])
  })

  it("weights the palette by screen time and joins near colours", () => {
    const palette = mergePalette([
      { ...shot(0, 1), palette: [{ hex: "#FF0000", weight: 1 }] },
      { ...shot(1, 9), palette: [{ hex: "#0000FF", weight: 1 }] },
      { ...shot(9, 10), palette: [{ hex: "#0505FA", weight: 1 }] },
    ])
    expect(palette).toEqual([
      { hex: "#0000FF", weight: 0.9 },
      { hex: "#FF0000", weight: 0.1 },
    ])
  })

  it("reports how many cuts land on the beat", () => {
    const rhythm = cutRhythm([shot(0, 1), shot(1, 2), shot(2, 3.3)], audio)
    expect(rhythm.onBeatShare).toBe(1)
    expect(rhythm.onDownbeatShare).toBe(0.5)
    expect(cutRhythm([shot(0, 1)], null).onBeatShare).toBeNull()
  })

  it("gives every shot to exactly one clip", () => {
    const shots = [shot(0, 9), shot(9, 12), shot(12, 20)]
    const first = within(shots, { start: 0, end: 10 })
    const second = within(shots, { start: 10, end: 20 })
    expect([...first, ...second]).toEqual(shots)
  })
})

function assembleInput(): AssembleInput {
  const shots = mergeRangeShots([
    { start: 0, shots: [shot(0, 2), shot(2, 5), shot(5, 8)] },
  ])
  return {
    id: "1f2e3d4c",
    url: "https://media-dev.sohizi.com/a.mp4",
    probe: {
      duration: 8,
      width: 1080,
      height: 1920,
      fps: 29.97,
      hasAudio: true,
      hasVideo: true,
    },
    shots,
    lines: [
      { id: "l001", text: "It began here.", start: 0.5, end: 1.9 },
      { id: "l002", text: "Then :::it grew.", start: 5.2, end: 7 },
    ],
    fades: [{ kind: "black", start: 4.8, end: 5.2 }],
    measurements: {
      duration: 8,
      shots,
      palette: [{ hex: "#102030", weight: 1 }],
      beats: audio.beats,
      downbeats: audio.downbeats,
      bpm: 120,
      meter: 4,
      loudness: audio.loudness,
    },
    transcript: { type: "transcript", words: [], language: "en" },
    audio: buildAudioMap(audio, []),
    overview: {
      title: 'The "Garage"',
      type: "documentary_short",
      look: "Warm film grain",
      avoid: ["Neon"],
      ease: "soft",
      fonts: [{ id: "Title", family: "Playfair", weight: 700, case: "as_is" }],
      characters: [
        {
          id: "Steve Jobs",
          name: "Steve",
          desc: "Beard",
          voice: "",
          onScreen: true,
        },
      ],
      places: [{ id: "garage", name: "Garage", desc: "Cluttered" }],
      props: [],
      scenes: [
        {
          firstShot: "s002",
          intent: "Hook",
          place: "garage",
          time: "",
          ambience: "",
        },
        {
          firstShot: "s003",
          intent: "Payoff",
          place: "moon",
          time: "",
          ambience: "",
        },
        {
          firstShot: "s999",
          intent: "Invented",
          place: "",
          time: "",
          ambience: "",
        },
      ],
      music: { present: true, desc: "Synth", tags: ["retro"] },
      unknowns: [],
    },
    parts: [
      {
        lines: [
          {
            line: "l001",
            who: "steve jobs",
            how: "calm",
            speakerVisible: true,
          },
          { line: "l002", who: "nobody", how: "", speakerVisible: false },
        ],
        shots: [
          {
            shot: "s001",
            desc: "Steve at a [bench]",
            make: "ai_video",
            size: "MCU",
            angle: "eye",
            move: "Push In",
            dof: "shallow",
            light: "tungsten",
            shows: ["Steve Jobs", "ghost"],
            tags: ["garage"],
            transition: "fade_black",
            still: "none",
            actions: ["Solders a chip"],
            sounds: ["Sizzle"],
            confidence: 3,
            overlays: [
              {
                make: "mograph",
                desc: "Year",
                text: "1976",
                font: "title",
                color: "red",
                rect: [0.1, 0.1, 2, 0.2],
                enter: "fade_in:0.3",
                exit: "",
              },
            ],
          },
          {
            shot: "s002",
            desc: "Board",
            make: "stock_video",
            size: "CU",
            angle: "pov",
            move: "!!",
            dof: "deep",
            light: "",
            shows: [],
            tags: [],
            transition: "whip_l",
            still: "none",
            actions: [],
            sounds: [],
            confidence: 0.2,
            overlays: [],
          },
        ],
      },
    ],
  }
}

describe("blueprint assembly", () => {
  const blueprint = assembleBlueprint(assembleInput())

  it("fits the schema even when the model's answers do not", () => {
    expect(findBlueprintProblems(blueprint)).toEqual([])
    expect(findBlueprintProblems({ ...blueprint, extra: 1 })).not.toEqual([])
  })

  it("uses measured values and keeps every shot", () => {
    expect(blueprint.meta.canvas).toEqual([1080, 1920, 29.97])
    expect(blueprint.style.palette).toEqual(["#102030"])
    expect(blueprint.music?.[0]).toMatchObject({ bpm: 120, meter: 4 })
    const shots = blueprint.scenes.flatMap((scene) => scene.shots)
    expect(shots.map((item) => item.src?.t)).toEqual([
      [0, 2],
      [2, 5],
      [5, 8],
    ])
    // Claimed but not visible in the frames, then measured, then undescribed.
    expect(shots[0]!.in).toBe("cut")
    expect(shots[1]!.in).toBe("whip_l:0.4")
    expect(shots[2]!.in).toBe("fade_black:0.4")
    expect(shots[2]!.conf).toBe(0)
  })

  it("drops references to things that were never defined", () => {
    const [first, second] = blueprint.scenes
    expect(first!.shots[0]!.shows).toEqual(["steve_jobs"])
    expect(first!.at).toBe("garage")
    expect(second!.at).toBeUndefined()
    expect(blueprint.scenes).toHaveLength(2)
    expect(second!.events.find((event) => event.line)?.who).toBe("narrator")
    expect(blueprint.chars?.narrator).toBeDefined()
  })

  it("makes valid ids", () => {
    expect(toBlueprintId("Élan Vital!")).toMatch(/^[a-z][a-z0-9_]*$/)
    expect(toBlueprintId("1976")).toBe("x_1976")
    expect(toBlueprintId("!!")).toBe("")
  })
})

describe("blueprint markdown", () => {
  const input = assembleInput()
  const blueprint = assembleBlueprint(input)

  it("summarises style and lists scenes in the overview", () => {
    const markdown = compileBlueprintToMarkdown(blueprint, input.measurements)
    expect(markdown).toContain('title: "The \\"Garage\\""')
    expect(markdown).toContain("- #102030 | 100% of screen time")
    expect(markdown).toContain(':::character[Steve]{id="steve_jobs"}')
    expect(markdown).toContain("| sc_01 | 0 | 5 | 2 | Hook |")
    expect(markdown).toContain("- Low confidence: s002, s003")
    expect(markdown).not.toContain(":::shot")
  })

  it("leaves the fidelity to the reader", () => {
    expect(blueprint.origin.fidelity).toBeUndefined()
    const markdown = compileBlueprintToMarkdown(blueprint, input.measurements)
    for (const level of ["exact", "structure", "style"]) {
      expect(markdown).toContain(`- \`${level}\`:`)
    }
  })

  it("translates one scene to our components", () => {
    const markdown = compileBlueprintToMarkdown(blueprint, input.measurements, {
      section: "scenes",
      sceneIds: ["sc_01"],
    })
    expect(markdown).toContain('size="medium_cu" angle="eye_level"')
    expect(markdown).toContain('move="push_in"')
    expect(markdown).toContain('trans_in="whip_pan 0.4"')
    expect(markdown).toContain('text="1976"')
    expect(markdown).toContain(
      "percent of the frame: s001_l1 [10, 10, 100, 20].",
    )
    expect(markdown).toContain("::cue[calm]")
    expect(markdown).not.toContain("## sc_02")
  })

  it("does not let source text open a block", () => {
    const markdown = compileBlueprintToMarkdown(blueprint, input.measurements, {
      section: "scenes",
      sceneIds: ["sc_02"],
    })
    const opened = markdown.match(/^:::[a-z]/gm)?.length
    const closed = markdown.match(/^:::$/gm)?.length
    expect(opened).toBe(closed)
  })
})
