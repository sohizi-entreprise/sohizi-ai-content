import { z } from "zod"

export const hfAspectRatioSchema = z.enum(["16:9", "9:16", "1:1", "4:5"])
export type HfAspectRatio = z.infer<typeof hfAspectRatioSchema>

export const HF_ASPECT_RATIO_DIMENSIONS: Record<
  HfAspectRatio,
  { width: number; height: number }
> = {
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
  "4:5": { width: 1080, height: 1350 },
}

export const hfCompositionVariableSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string().min(1),
    type: z.literal("string"),
    label: z.string().min(1),
    description: z.string().optional(),
    default: z.string(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("number"),
    label: z.string().min(1),
    description: z.string().optional(),
    default: z.number(),
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("color"),
    label: z.string().min(1),
    description: z.string().optional(),
    default: z.string(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("boolean"),
    label: z.string().min(1),
    description: z.string().optional(),
    default: z.boolean(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("enum"),
    label: z.string().min(1),
    description: z.string().optional(),
    default: z.string(),
    options: z.array(
      z.object({
        value: z.string(),
        label: z.string(),
      }),
    ),
  }),
])

export type HfCompositionVariable = z.infer<typeof hfCompositionVariableSchema>

export const hfStyleTokensSchema = z.object({
  primaryColor: z.string().default("#6366f1"),
  secondaryColor: z.string().default("#22d3ee"),
  accentColor: z.string().default("#f43f5e"),
  backgroundColor: z.string().default("#09090f"),
  surfaceColor: z.string().default("rgba(255, 255, 255, 0.06)"),
  textColor: z.string().default("#f8fafc"),
  mutedTextColor: z.string().default("#94a3b8"),
  displayFont: z.string().default("Space Grotesk"),
  bodyFont: z.string().default("Inter"),
  monoFont: z.string().default("JetBrains Mono"),
  grainOpacity: z.number().min(0).max(0.3).default(0.03),
  vignetteIntensity: z.number().min(0).max(0.8).default(0.18),
})

export type HfStyleTokens = z.infer<typeof hfStyleTokensSchema>

export const hfCameraWaypointSchema = z.object({
  id: z.string().default("wp"),
  time: z
    .number()
    .min(0)
    .describe("Start time of camera arrival/hold in seconds"),
  focusX: z
    .number()
    .describe(
      "Focal X coordinate in stage pixels (e.g. 960 for 1920px center)",
    ),
  focusY: z
    .number()
    .describe(
      "Focal Y coordinate in stage pixels (e.g. 540 for 1080px center)",
    ),
  scale: z.number().min(0.2).max(6).default(1),
  rotation: z.number().min(-180).max(180).default(0),
  dwellSeconds: z
    .number()
    .min(0)
    .default(0)
    .describe(
      "How long the camera rests at this waypoint before sweeping to the next",
    ),
  ease: z.string().default("power3.inOut"),
  shake: z
    .object({
      intensity: z.number().min(0).max(50).default(4),
      frequency: z.number().min(1).max(30).default(10),
    })
    .optional(),
})

export type HfCameraWaypoint = z.infer<typeof hfCameraWaypointSchema>

export const hfCamera2DRigSchema = z.object({
  enabled: z.boolean().default(true),
  worldWidth: z.number().positive().optional(),
  worldHeight: z.number().positive().optional(),
  waypoints: z.array(hfCameraWaypointSchema).default([]),
})

export type HfCamera2DRig = z.infer<typeof hfCamera2DRigSchema>

/** Transitions that blend the two clips meeting at a cut, rather than drawing an effect on top. */
export const HF_CUT_TRANSITION_NAMES = [
  "dissolve",
  "fade",
  "wipe",
  "slide",
  "zoom",
] as const

export const hfShaderNameSchema = z.enum([
  ...HF_CUT_TRANSITION_NAMES,
  "whip-pan",
  "domain-warp",
  "ridged-burn",
  "sdf-iris",
  "ripple-waves",
  "gravitational-lens",
  "cinematic-zoom",
  "chromatic-split",
  "glitch",
  "swirl-vortex",
  "thermal-distortion",
  "flash-through-white",
  "cross-warp-morph",
  "light-leak",
])

export const hfTransitionDirectionSchema = z.enum([
  "left-to-right",
  "right-to-left",
  "top-to-bottom",
  "bottom-to-top",
])

export type HfTransitionDirection = z.infer<typeof hfTransitionDirectionSchema>

export const hfShaderTransitionSchema = z.object({
  id: z.string().min(1),
  time: z
    .number()
    .min(0)
    .describe("Cut time in seconds: the startTime of the incoming clip"),
  duration: z.number().min(0.1).max(4).default(0.7),
  shader: hfShaderNameSchema,
  ease: z.string().default("power2.inOut"),
  direction: hfTransitionDirectionSchema
    .optional()
    .describe("Only used by wipe and slide"),
  blendAudio: z
    .boolean()
    .optional()
    .describe(
      "Crossfade the sound of the two clips. Only used by dissolve, fade, wipe, slide and zoom",
    ),
})

export type HfShaderTransition = z.infer<typeof hfShaderTransitionSchema>

export const hfSpeedRampPointSchema = z.object({
  t: z.number().min(0).describe("Clip-local seconds from start of clip"),
  v: z.number().min(0.1).max(10).describe("Playback speed multiplier"),
  curve: z.number().min(-1).max(1).optional(),
})

export const hfColorGradingLutSchema = z.union([
  z.string().min(1),
  z.object({
    src: z.string().min(1),
    intensity: z.number().min(0).max(1).default(1),
  }),
])

export const hfColorGradingSchema = z.object({
  preset: z.string().optional(),
  intensity: z.number().min(0).max(1).optional(),
  lut: hfColorGradingLutSchema.optional(),
  adjust: z
    .object({
      exposure: z.number().optional(),
      contrast: z.number().optional(),
      saturation: z.number().optional(),
      highlights: z.number().optional(),
      shadows: z.number().optional(),
      whites: z.number().optional(),
      blacks: z.number().optional(),
      temperature: z.number().optional(),
      tint: z.number().optional(),
    })
    .optional(),
  details: z
    .object({
      grain: z.number().min(0).max(1).optional(),
      vignette: z.number().min(0).max(1).optional(),
      halation: z.number().min(0).max(1).optional(),
    })
    .optional(),
  effects: z
    .object({
      bloom: z.number().min(0).max(3).optional(),
      chromaticAberration: z.number().min(0).max(1).optional(),
      scanlines: z.number().min(0).max(1).optional(),
      pixelate: z.number().min(0).max(1).optional(),
      dither: z.number().min(0).max(1).optional(),
      kuwahara: z.number().min(0).max(1).optional(),
    })
    .optional(),
})

export type HfColorGrading = z.infer<typeof hfColorGradingSchema>

export const hfObjectPositionSchema = z.object({
  xPercent: z
    .number()
    .min(0)
    .max(100)
    .default(50)
    .describe(
      "Horizontal focal point percentage (0 = left, 50 = center, 100 = right)",
    ),
  yPercent: z
    .number()
    .min(0)
    .max(100)
    .default(50)
    .describe(
      "Vertical focal point percentage (0 = top, 50 = center, 100 = bottom)",
    ),
})

export type HfObjectPosition = z.infer<typeof hfObjectPositionSchema>

export const hfCropInsetsSchema = z.object({
  top: z
    .number()
    .min(0)
    .max(95)
    .default(0)
    .describe("Top inset percentage (0-95)"),
  right: z
    .number()
    .min(0)
    .max(95)
    .default(0)
    .describe("Right inset percentage (0-95)"),
  bottom: z
    .number()
    .min(0)
    .max(95)
    .default(0)
    .describe("Bottom inset percentage (0-95)"),
  left: z
    .number()
    .min(0)
    .max(95)
    .default(0)
    .describe("Left inset percentage (0-95)"),
  roundness: z.number().min(0).default(0).describe("Inset corner radius in px"),
})

export type HfCropInsets = z.infer<typeof hfCropInsetsSchema>

export const hfMediaMaskSchema = z.object({
  shape: z
    .enum([
      "none",
      "circle",
      "ellipse",
      "diamond",
      "hexagon",
      "octagon",
      "star",
      "diagonal-split",
      "custom-polygon",
      "radial-fade",
      "linear-fade",
    ])
    .default("none"),
  polygonPoints: z
    .string()
    .optional()
    .describe(
      "Custom CSS polygon points, e.g. '10% 0%, 100% 0%, 90% 100%, 0% 100%'",
    ),
  featherPx: z.number().min(0).max(200).optional(),
  invert: z.boolean().optional(),
})

export type HfMediaMask = z.infer<typeof hfMediaMaskSchema>

export const hfBlendModeSchema = z.enum([
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
])

export type HfBlendMode = z.infer<typeof hfBlendModeSchema>

export const hfMediaTransformSchema = z.object({
  rotation: z.number().min(-360).max(360).optional(),
  scaleX: z.number().min(-10).max(10).optional(),
  scaleY: z.number().min(-10).max(10).optional(),
  skewX: z.number().min(-85).max(85).optional(),
  skewY: z.number().min(-85).max(85).optional(),
})

export type HfMediaTransform = z.infer<typeof hfMediaTransformSchema>

export const hfMediaFilterSchema = z.object({
  blurPx: z.number().min(0).max(100).optional(),
  brightness: z.number().min(0).max(5).optional(),
  contrast: z.number().min(0).max(5).optional(),
  saturate: z.number().min(0).max(5).optional(),
  hueRotateDeg: z.number().min(-360).max(360).optional(),
  grayscale: z.number().min(0).max(1).optional(),
  sepia: z.number().min(0).max(1).optional(),
  dropShadow: z.string().optional(),
})

export type HfMediaFilter = z.infer<typeof hfMediaFilterSchema>

export const hfMediaEnterSchema = z.object({
  preset: z
    .enum([
      "none",
      "fade",
      "scale-in",
      "slide-up",
      "slide-down",
      "slide-left",
      "slide-right",
      "blur-in",
      "wipe-left",
      "wipe-up",
      "iris-in",
    ])
    .default("none"),
  duration: z.number().min(0.05).max(5).default(0.5),
  ease: z.string().default("power3.out"),
})

export type HfMediaEnter = z.infer<typeof hfMediaEnterSchema>

export const hfMediaExitSchema = z.object({
  preset: z
    .enum([
      "none",
      "fade",
      "scale-out",
      "slide-down",
      "slide-up",
      "slide-left",
      "slide-right",
      "blur-out",
      "wipe-right",
      "iris-out",
    ])
    .default("none"),
  duration: z.number().min(0.05).max(5).default(0.4),
  ease: z.string().default("power2.in"),
})

export type HfMediaExit = z.infer<typeof hfMediaExitSchema>

export const hfVideoClipSpecSchema = z.object({
  kind: z.literal("video"),
  src: z.string().min(1),
  mediaStart: z.number().min(0).optional(),
  hasAudio: z.boolean().default(false),
  volume: z.number().min(0).max(3.98).default(1),
  fadeIn: z.number().min(0).optional(),
  fadeOut: z.number().min(0).optional(),
  fit: z.enum(["cover", "contain"]).default("cover"),
  objectPosition: hfObjectPositionSchema.optional(),
  opacity: z.number().min(0).max(1).default(1),
  borderRadius: z.number().min(0).default(0),
  layout: z
    .object({
      x: z.number(),
      y: z.number(),
      width: z.number().positive(),
      height: z.number().positive(),
    })
    .optional(),
  crop: hfCropInsetsSchema.optional(),
  mask: hfMediaMaskSchema.optional(),
  blendMode: hfBlendModeSchema.optional(),
  transform: hfMediaTransformSchema.optional(),
  filter: hfMediaFilterSchema.optional(),
  speedRamp: z.array(hfSpeedRampPointSchema).optional(),
  colorGrading: hfColorGradingSchema.optional(),
  enter: hfMediaEnterSchema.optional(),
  exit: hfMediaExitSchema.optional(),
})

export type HfVideoClipSpec = z.infer<typeof hfVideoClipSpecSchema>

export const hfAudioClipSpecSchema = z.object({
  kind: z.literal("audio"),
  src: z.string().min(1),
  mediaStart: z.number().min(0).optional(),
  volume: z.number().min(0).max(3.98).default(1),
  fadeIn: z.number().min(0).optional(),
  fadeOut: z.number().min(0).optional(),
  speedRamp: z.array(hfSpeedRampPointSchema).optional(),
})

export type HfAudioClipSpec = z.infer<typeof hfAudioClipSpecSchema>

export const hfImageClipSpecSchema = z.object({
  kind: z.literal("image"),
  src: z.string().min(1),
  fit: z.enum(["cover", "contain"]).default("cover"),
  objectPosition: hfObjectPositionSchema.optional(),
  opacity: z.number().min(0).max(1).default(1),
  borderRadius: z.number().min(0).default(0),
  layout: z
    .object({
      x: z.number(),
      y: z.number(),
      width: z.number().positive(),
      height: z.number().positive(),
    })
    .optional(),
  crop: hfCropInsetsSchema.optional(),
  mask: hfMediaMaskSchema.optional(),
  blendMode: hfBlendModeSchema.optional(),
  transform: hfMediaTransformSchema.optional(),
  filter: hfMediaFilterSchema.optional(),
  kenBurns: z
    .enum(["none", "zoom-in", "zoom-out", "pan-left", "pan-right"])
    .default("none"),
  colorGrading: hfColorGradingSchema.optional(),
  enter: hfMediaEnterSchema.optional(),
  exit: hfMediaExitSchema.optional(),
})

export type HfImageClipSpec = z.infer<typeof hfImageClipSpecSchema>

export const hfMotionElementSchema = z.object({
  id: z.string().min(1),
  type: z
    .enum(["text", "badge", "card", "shape", "counter", "line", "svg"])
    .default("text"),
  x: z.number().describe("X coordinate in stage pixels"),
  y: z.number().describe("Y coordinate in stage pixels"),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  anchor: z.enum(["center", "top-left"]).default("center"),
  zIndex: z.number().int().default(1),
  text: z.string().optional(),
  variableId: z.string().optional(),
  splitBy: z.enum(["none", "words", "chars"]).default("none"),
  counter: z
    .object({
      from: z.number(),
      to: z.number(),
      decimals: z.number().int().min(0).max(6).default(0),
      prefix: z.string().default(""),
      suffix: z.string().default(""),
      duration: z.number().positive().default(1.6),
      ease: z.string().default("expo.out"),
    })
    .optional(),
  svgContent: z.string().optional(),
  style: z
    .object({
      fontFamily: z.string().optional(),
      fontSize: z.number().positive().optional(),
      fontWeight: z.union([z.number(), z.string()]).optional(),
      color: z.string().optional(),
      letterSpacing: z.string().optional(),
      lineHeight: z.union([z.number(), z.string()]).optional(),
      textTransform: z.enum(["none", "uppercase", "lowercase"]).optional(),
      textAlign: z.enum(["left", "center", "right"]).optional(),
      backgroundColor: z.string().optional(),
      backgroundGradient: z.string().optional(),
      borderColor: z.string().optional(),
      borderWidth: z.number().min(0).optional(),
      borderRadius: z.number().min(0).optional(),
      backdropBlur: z.number().min(0).optional(),
      opacity: z.number().min(0).max(1).optional(),
      boxShadow: z.string().optional(),
      padding: z.string().optional(),
    })
    .optional(),
  enter: z
    .object({
      preset: z
        .enum([
          "none",
          "fade-up",
          "fade-down",
          "slide-left",
          "slide-right",
          "scale-pop",
          "blur-in",
          "draw-line",
          "draw-stroke",
          "wipe-reveal",
          "mask-reveal",
        ])
        .default("fade-up"),
      delay: z.number().min(0).default(0),
      duration: z.number().min(0.05).max(10).default(0.65),
      stagger: z.number().min(0).max(2).default(0.06),
      distance: z.number().default(36),
      ease: z.string().default("power3.out"),
    })
    .optional(),
  idle: z
    .object({
      preset: z
        .enum(["none", "float", "breathe", "pulse", "spin-slow", "rotate-slow"])
        .default("none"),
      amplitude: z.number().default(6),
      cycleSeconds: z.number().min(0.3).max(20).default(2.4),
    })
    .optional(),
  exit: z
    .object({
      preset: z
        .enum([
          "none",
          "fade-down",
          "fade-out",
          "scale-down",
          "slide-out-left",
          "blur-out",
        ])
        .default("none"),
      startBeforeEnd: z.number().min(0.05).default(0.45),
      duration: z.number().min(0.05).max(5).default(0.4),
      ease: z.string().default("power2.in"),
    })
    .optional(),
})

export type HfMotionElement = z.infer<typeof hfMotionElementSchema>

export const hfExplicitGsapTweenSchema = z.object({
  target: z
    .string()
    .min(1)
    .describe("Element ID or scoped selector inside clip"),
  method: z.enum(["fromTo", "to", "set"]).default("fromTo"),
  start: z.number().min(0).describe("Clip-local start time in seconds"),
  duration: z.number().min(0).default(0.6),
  fromVars: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
  toVars: z.record(z.string(), z.union([z.string(), z.number()])),
  ease: z.string().optional(),
})

export type HfExplicitGsapTween = z.infer<typeof hfExplicitGsapTweenSchema>

export const hfMotionGraphicClipSpecSchema = z.object({
  kind: z.literal("motion-graphic"),
  background: z
    .object({
      color: z.string().optional(),
      gradient: z.string().optional(),
      gridPattern: z.boolean().optional(),
      glowOrbs: z
        .array(
          z.object({
            x: z.number(),
            y: z.number(),
            size: z.number().positive(),
            color: z.string(),
            opacity: z.number().min(0).max(1).default(0.22),
          }),
        )
        .optional(),
    })
    .optional(),
  elements: z.array(hfMotionElementSchema).default([]),
  gsapTweens: z.array(hfExplicitGsapTweenSchema).optional(),
  customFragment: z
    .object({
      html: z.string(),
      css: z.string().optional(),
      timelineJs: z
        .string()
        .optional()
        .describe(
          "JS body receiving (tl, root, duration, random) to attach bespoke GSAP tweens",
        ),
    })
    .optional(),
})

export type HfMotionGraphicClipSpec = z.infer<
  typeof hfMotionGraphicClipSpecSchema
>

const vec3Schema = z.tuple([z.number(), z.number(), z.number()])

export const hfThreeCameraKeyframeSchema = z.object({
  time: z.number().min(0).describe("Clip-local seconds"),
  position: vec3Schema,
  lookAt: vec3Schema.default([0, 0, 0]),
  fov: z.number().min(10).max(120).optional(),
  ease: z.string().default("power2.inOut"),
})

export const hfThreeLightSchema = z.object({
  type: z
    .enum(["ambient", "directional", "point", "spot", "hemisphere"])
    .default("directional"),
  color: z.string().default("#ffffff"),
  groundColor: z.string().optional(),
  intensity: z.number().min(0).max(50).default(2),
  position: vec3Schema.optional(),
})

export const hfThreeObjectSchema = z.object({
  id: z.string().min(1),
  geometry: z
    .enum([
      "box",
      "sphere",
      "torus",
      "torusKnot",
      "icosahedron",
      "octahedron",
      "cylinder",
      "plane",
      "ring",
      "wireCoil",
      "gridHelper",
      "particles",
    ])
    .default("icosahedron"),
  args: z.array(z.number()).optional(),
  count: z.number().int().min(1).max(5000).optional(),
  spread: z.number().positive().optional(),
  material: z
    .object({
      type: z
        .enum(["standard", "physical", "basic", "wireframe", "points"])
        .default("physical"),
      color: z.string().default("#6366f1"),
      emissive: z.string().optional(),
      emissiveIntensity: z.number().min(0).max(10).optional(),
      metalness: z.number().min(0).max(1).default(0.35),
      roughness: z.number().min(0).max(1).default(0.25),
      wireframe: z.boolean().optional(),
      opacity: z.number().min(0).max(1).default(1),
      size: z.number().positive().optional(),
    })
    .optional(),
  position: vec3Schema.default([0, 0, 0]),
  rotation: vec3Schema.default([0, 0, 0]),
  scale: vec3Schema.default([1, 1, 1]),
  spinPerSecond: vec3Schema.optional(),
  keyframes: z
    .array(
      z.object({
        time: z.number().min(0),
        position: vec3Schema.optional(),
        rotation: vec3Schema.optional(),
        scale: vec3Schema.optional(),
        ease: z.string().default("power2.inOut"),
      }),
    )
    .optional(),
})

export type HfThreeObject = z.infer<typeof hfThreeObjectSchema>

export const hfThreeSceneClipSpecSchema = z.object({
  kind: z.literal("three-scene"),
  transparentBackground: z.boolean().default(true),
  backgroundColor: z.string().optional(),
  seed: z.number().int().default(42),
  fog: z
    .object({
      color: z.string(),
      near: z.number().positive(),
      far: z.number().positive(),
    })
    .optional(),
  camera: z
    .object({
      fov: z.number().min(10).max(120).default(45),
      keyframes: z.array(hfThreeCameraKeyframeSchema).default([]),
      orbit: z
        .object({
          radius: z.number().positive().default(6),
          height: z.number().default(1.8),
          startAngleDeg: z.number().default(0),
          endAngleDeg: z.number().default(180),
          target: vec3Schema.default([0, 0, 0]),
        })
        .optional(),
    })
    .default({ fov: 45, keyframes: [] }),
  lights: z.array(hfThreeLightSchema).default([]),
  objects: z.array(hfThreeObjectSchema).default([]),
  customThreeJs: z
    .object({
      setupJs: z
        .string()
        .optional()
        .describe(
          "JS body receiving (THREE, scene, camera, renderer, objects, random) executed once at init",
        ),
      poseAtJs: z
        .string()
        .optional()
        .describe(
          "JS body receiving (t, progress, THREE, scene, camera, objects, random) executed deterministically on every hf-seek",
        ),
    })
    .optional(),
})

export type HfThreeSceneClipSpec = z.infer<typeof hfThreeSceneClipSpecSchema>

export const hfRegistryBlockClipSpecSchema = z.object({
  kind: z.literal("registry-block"),
  blockId: z.string().min(1),
  variableValues: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .default({}),
  htmlTemplate: z.string().optional(),
})

export type HfRegistryBlockClipSpec = z.infer<
  typeof hfRegistryBlockClipSpecSchema
>

export const hfClipSpecSchema = z.discriminatedUnion("kind", [
  hfVideoClipSpecSchema,
  hfAudioClipSpecSchema,
  hfImageClipSpecSchema,
  hfMotionGraphicClipSpecSchema,
  hfThreeSceneClipSpecSchema,
  hfRegistryBlockClipSpecSchema,
])

export type HfClipSpec = z.infer<typeof hfClipSpecSchema>

export type HfLintFinding = {
  code: string
  severity: "error" | "warning" | "info"
  message: string
  fixHint?: string
  selector?: string
  elementId?: string
}

export type HfLintSummary = {
  ok: boolean
  errorCount: number
  warningCount: number
  infoCount: number
  findings: HfLintFinding[]
}

export type HfToolCallRecord = {
  toolCallId: string
  toolName: string
  args: Record<string, unknown>
  resultSummary: string
  ok: boolean
}
