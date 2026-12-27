import { describe, expect, it } from "bun:test"
import { renderAudioMap } from "./audio-report"
import type { HfAudioMap } from "./model"
import { reportCuts, reportFrames } from "./preview"
import { findCuts, pickPreviewTimes, previewWindow } from "./preview-times"
import {
  mapOnTimeline,
  timelineBeats,
  transcriptOnTimeline,
} from "./timeline-audio"

const clip = (
  clipKey: string,
  startTime: number,
  durationSeconds: number,
  type = "video",
) => ({ clipKey, startTime, durationSeconds, type })
const clips = [
  clip("a", 0, 4),
  clip("b", 4, 4),
  clip("title", 4.01, 2, "motion-graphic"),
  clip("song", 0, 10, "audio"),
]
const base = { duration: 10, clips, downbeats: [0, 2, 4, 6] }

describe("preview times", () => {
  it("shows the middle of each visible clip", () => {
    expect(pickPreviewTimes({ ...base, focus: "clips" })).toEqual([2, 5.01, 6])
  })

  it("shows the entrance, middle and exit of a single clip", () => {
    expect(
      pickPreviewTimes({ ...base, focus: "clips", clipKeys: ["b"] }),
    ).toEqual([4.4, 6, 7.6])
  })

  it("shows both sides of a cut, joining clips that start together", () => {
    expect(findCuts(clips, { start: 0, end: 10 })).toEqual([
      { time: 4, clipKeys: ["b", "title"] },
    ])
    expect(pickPreviewTimes({ ...base, focus: "cuts" })).toEqual([3.92, 4.08])
  })

  it("follows downbeats inside the range", () => {
    expect(
      pickPreviewTimes({
        ...base,
        focus: "beats",
        range: { start: 1, end: 5 },
      }),
    ).toEqual([2, 4])
  })

  it("keeps exact times ordered, distinct and inside the video", () => {
    expect(
      pickPreviewTimes({ ...base, focus: "clips", at: [99, 3, 3.01, 1] }),
    ).toEqual([1, 3, 9.96])
  })

  it("draws at most eight frames unless asked for more", () => {
    const many = Array.from({ length: 40 }, (_, i) => clip(`c${i}`, i, 1))
    const input = { ...base, clips: many, duration: 40 }
    for (const focus of ["clips", "cuts", "motion"] as const) {
      expect(pickPreviewTimes({ ...input, focus })).toHaveLength(8)
    }
    expect(previewWindow({ ...input, clipKeys: ["c3", "c5"] })).toEqual({
      start: 3,
      end: 6,
    })
  })
})

const map: HfAudioMap = {
  type: "audio_map",
  duration: 20,
  beats: [1, 1.5, 2, 2.5, 3, 3.5],
  downbeats: [1, 3],
  beatStrengths: [1, 0.4, 0.8, 0.4, 0.9, 0.3],
  bpm: 120,
  meter: 4,
  beatRegularity: 1,
  onsets: [],
  sections: [{ start: 0, end: 20, energy: 0.5 }],
  silences: [[0, 0.5]],
  loudness: { integratedLufs: -14, truePeakDb: -1, rangeLu: 4 },
  waveformPeaks: [],
  chunks: [],
  hasMusicalBeat: true,
}

describe("audio on the timeline", () => {
  // Plays the file from 1 s, starting 10 s into the video.
  const timing = { startTime: 10, durationSeconds: 2, mediaStart: 1 }
  const window = { start: 0, end: 60 }

  it("gives beats in timeline seconds and keeps downbeats", () => {
    expect(
      timelineBeats([{ clipKey: "song", timing, map }], window).map(
        ({ time, isDownbeat }) => [time, isDownbeat],
      ),
    ).toEqual([
      [10, true],
      [10.5, false],
      [11, false],
      [11.5, false],
    ])
  })

  it("drops what the clip does not play", () => {
    const heard = mapOnTimeline(timing, map, window)
    const transcript = transcriptOnTimeline(
      timing,
      {
        type: "transcript",
        words: [
          { word: "ignore", start: 0.1, end: 0.4 },
          { word: "hello", start: 2, end: 2.4 },
        ],
        language: "en",
      },
      window,
    )
    expect(transcript.words).toEqual([{ word: "hello", start: 11, end: 11.4 }])
    expect(heard.beatStrengths).toEqual([1, 0.4, 0.8, 0.4])
    expect(heard.silences).toEqual([])
    const text = renderAudioMap(heard, transcript)
    expect(text).toContain("11.00 hello")
    expect(renderAudioMap(heard, null)).toContain("generateTranscript")
    expect(text).toContain("Downbeats: 10.00")
    expect(text).toContain("Strongest beats: 10.00 11.00")
  })

  it("says so when a list is cut short", () => {
    const beats = Array.from({ length: 500 }, (_, i) => i / 2)
    expect(renderAudioMap({ ...map, beats }, null)).toContain("200 more")
  })
})

describe("preview report", () => {
  it("measures each cut against the nearest beat", () => {
    const beats = [
      { time: 4, isDownbeat: true, clipKey: "song" },
      { time: 4.5, isDownbeat: false, clipKey: "song" },
    ]
    const report = reportCuts(
      [
        { time: 4.02, clipKeys: ["b"] },
        { time: 4.7, clipKeys: ["c"] },
      ],
      beats,
    )
    expect(report).toContain("4.02s b: on the downbeat")
    expect(report).toContain("4.70s c: 0.20s after the beat at 4.50s")
    expect(reportCuts([{ time: 1, clipKeys: ["a"] }], [])).toBe("")
  })

  it("lists a repeated problem once with all its times", () => {
    const frame = (time: number) => ({
      time,
      clips: [],
      layout: [
        {
          code: "text_box_overflow",
          severity: "error",
          selector: "#t",
          message: "Text is cut off.",
        },
        { code: "x", severity: "info", selector: "#t", message: "Minor." },
      ],
      contrast: [],
    })
    const report = reportFrames({
      frames: [frame(1), frame(2)],
      errors: [],
      missingMedia: [{ url: "https://x/a.mp4", reason: "404" }],
    })
    expect(report.match(/Text is cut off/g)).toHaveLength(1)
    expect(report).toContain("(at 1, 2s)")
    expect(report).not.toContain("Minor.")
    expect(report).toContain("https://x/a.mp4")
    expect(report).toContain("nothing on screen")
  })
})
