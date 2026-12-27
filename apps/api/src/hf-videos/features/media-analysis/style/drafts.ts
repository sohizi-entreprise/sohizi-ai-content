import { z } from "zod"

/**
 * What the vision model fills in. No draft has a time field: shots and lines
 * are measured, numbered and named by code, and the model only describes them.
 */
const makeSchema = z.enum([
  "ai_video",
  "ai_image",
  "stock_video",
  "stock_image",
  "mograph",
  "user",
])

const entitySchema = z.object({
  id: z.string().describe("Lowercase snake_case, e.g. steve_jobs"),
  name: z.string(),
  desc: z.string().describe("Lasting appearance, enough to recreate it"),
})

export const overviewDraftSchema = z.object({
  title: z.string(),
  type: z.string().describe("Format, e.g. documentary_short, product_ad"),
  look: z
    .string()
    .describe("Overall visual style: lighting, colour, texture, medium"),
  avoid: z.array(z.string()).describe("What would break this style"),
  ease: z.string().describe("Usual animation easing, in a few words"),
  fonts: z.array(
    z.object({
      id: z.string().describe("Role, e.g. title, caption"),
      family: z.string().describe("Closest widely available family"),
      weight: z.number(),
      case: z.enum(["upper", "lower", "title", "as_is"]),
    }),
  ),
  characters: z.array(
    entitySchema.extend({
      voice: z.string().describe("Voice casting; empty when never heard"),
      onScreen: z.boolean(),
    }),
  ),
  places: z.array(entitySchema),
  props: z.array(entitySchema),
  scenes: z
    .array(
      z.object({
        firstShot: z.string().describe("Id of the scene's first shot"),
        intent: z.string().describe("What the scene does for the viewer"),
        place: z.string().describe("Place id, or empty"),
        time: z.string().describe("Time of day or period, or empty"),
        ambience: z.string().describe("Background sound, or empty"),
      }),
    )
    .describe("In order, covering the whole video"),
  music: z.object({
    present: z.boolean(),
    desc: z.string(),
    tags: z.array(z.string()),
  }),
  unknowns: z.array(z.string()).describe("What the footage leaves unclear"),
})

const layerDraftSchema = z.object({
  make: makeSchema,
  desc: z.string().describe("Look and behaviour of the overlay"),
  text: z.string().describe("Exact on-screen text, or empty"),
  font: z.string().describe("Font id, or empty"),
  color: z.string().describe("#RRGGBB, or empty"),
  rect: z
    .array(z.number())
    .describe("[x, y, width, height] as fractions of the frame"),
  enter: z.string().describe("type or type:seconds, e.g. fade_in:0.3"),
  exit: z.string().describe("type or type:seconds, or empty"),
})

export const partDraftSchema = z.object({
  shots: z.array(
    z.object({
      shot: z.string().describe("Shot id from the list"),
      desc: z.string().describe("Subject, action and composition"),
      make: makeSchema.describe("Best way to recreate this shot"),
      size: z.enum([
        "EWS",
        "WS",
        "MWS",
        "MS",
        "MCU",
        "CU",
        "ECU",
        "INSERT",
        "AERIAL",
        "TOP",
      ]),
      angle: z.enum(["eye", "low", "high", "top_down", "dutch", "pov"]),
      move: z
        .string()
        .describe("e.g. static, push_in:slow, pan_left:med, handheld"),
      dof: z.enum(["shallow", "medium", "deep"]),
      light: z.string(),
      shows: z
        .array(z.string())
        .describe("Ids of characters, places and props in frame"),
      tags: z.array(z.string()).describe("2 to 5 stock search keywords"),
      transition: z
        .enum([
          "cut",
          "dissolve",
          "fade_black",
          "fade_white",
          "whip_l",
          "whip_r",
          "wipe_l",
          "wipe_r",
          "match",
        ])
        .describe("How this shot arrives"),
      still: z.enum(["none", "kenburns", "parallax"]),
      actions: z.array(z.string()).describe("Key actions, in order"),
      sounds: z.array(z.string()).describe("Sound effects heard"),
      overlays: z.array(layerDraftSchema).describe("Bottom to top"),
      confidence: z.number().describe("0 to 1"),
    }),
  ),
  lines: z.array(
    z.object({
      line: z.string().describe("Line id from the list"),
      who: z.string().describe("Character id of the speaker"),
      how: z.string().describe("Delivery, in a few words"),
      speakerVisible: z.boolean(),
    }),
  ),
})

export type OverviewDraft = z.infer<typeof overviewDraftSchema>
export type PartDraft = z.infer<typeof partDraftSchema>
export type ShotDraft = PartDraft["shots"][number]
