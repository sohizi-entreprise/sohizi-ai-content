import { z } from "zod"
import { MAX_PREVIEW_FRAMES } from "@/hf-videos/features/media-analysis/preview-times"

const rangeSchema = z
  .object({
    start: z.number().min(0),
    end: z.number().positive(),
  })
  .refine((range) => range.end > range.start, "end must be after start")

export const previewTimelineSchema = z
  .object({
    focus: z
      .enum(["clips", "cuts", "beats", "motion"])
      .default("clips")
      .describe(
        "What to look at. clips: one frame per clip. cuts: just before and after each cut. beats: frames on downbeats. motion: evenly spaced frames, for checking an animation.",
      ),
    at: z
      .array(z.number().min(0))
      .min(1)
      .max(MAX_PREVIEW_FRAMES)
      .optional()
      .describe(
        "Exact timeline seconds. Overrides focus. One or two times return full-size frames.",
      ),
    range: rangeSchema
      .optional()
      .describe("Only look at this part of the timeline, in seconds."),
    clipKeys: z
      .array(z.string().min(1))
      .min(1)
      .max(20)
      .optional()
      .describe("Only look at these clips."),
  })
  .describe(
    "See the current cut as images, with a report of what is on screen, text that overflows or is hard to read, media that failed to load, and how far each cut is from the beat. Runs after this step's edits. Takes 5 to 20 seconds and is limited per task, so finish a batch of edits first.",
  )

export const getAudioMapSchema = z
  .object({
    assetId: z
      .uuid()
      .optional()
      .describe(
        "Map this audio or video file. Times are seconds in the file, to use as mediaStart.",
      ),
    range: rangeSchema
      .optional()
      .describe(
        "Without assetId: the part of the timeline to map. With assetId: the part of the file.",
      ),
  })
  .describe(
    "Beats, downbeats, silences, sections and loudness, plus spoken words when generateTranscript has been used on the file. Free. Without assetId it maps every sound on the timeline, in timeline seconds with trims and speed changes applied, to use as startTime.",
  )

export const generateTranscriptSchema = z
  .object({
    assetId: z.uuid().describe("An audio or video file with speech."),
  })
  .describe(
    "Turn the speech in a file into words with exact times. Costs credits, so use it only when the words matter, such as captions, cuts on a word, or finding a quote. Each file is transcribed once: a second call is free, and getAudioMap then includes the words.",
  )

export const analyzeStyleSchema = z
  .object({
    assetId: z.uuid().describe("An uploaded video, up to 20 minutes long."),
  })
  .describe(
    "Break an uploaded video down in the background into a complete blueprint: every shot, line, overlay and sound, plus its look, pacing and music. Each video is analysed once, whatever the new video will copy from it. Returns at once; a note arrives when it is ready, usually after a few minutes. Then read it with getStyleBlueprint.",
  )

export const getStyleBlueprintSchema = z
  .object({
    assetId: z
      .uuid()
      .optional()
      .describe("The analysed video. Leave out for the most recent one."),
    section: z
      .enum(["overview", "scenes"])
      .default("overview")
      .describe(
        "overview: style, pacing, cast, music and a list of scenes. scenes: every shot of the chosen scenes.",
      ),
    sceneIds: z
      .array(z.string().min(1))
      .min(1)
      .max(6)
      .optional()
      .describe("Scene ids from the overview. Required for scenes."),
  })
  .describe(
    "Read the blueprint of an analysed video as markdown. It describes the whole video; its Fidelity section says what to keep for an exact, structure or style copy. Read the overview first, then only the scenes you need.",
  )

export type PreviewTimelineInput = z.infer<typeof previewTimelineSchema>
export type GetAudioMapInput = z.infer<typeof getAudioMapSchema>
export type GenerateTranscriptInput = z.infer<typeof generateTranscriptSchema>
export type AnalyzeStyleInput = z.infer<typeof analyzeStyleSchema>
export type GetStyleBlueprintInput = z.infer<typeof getStyleBlueprintSchema>
