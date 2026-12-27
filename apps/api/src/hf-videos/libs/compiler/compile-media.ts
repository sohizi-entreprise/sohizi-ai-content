import type {
  HfAudioClipSpec,
  HfBlendMode,
  HfColorGrading,
  HfCropInsets,
  HfImageClipSpec,
  HfMediaEnter,
  HfMediaExit,
  HfMediaFilter,
  HfMediaMask,
  HfMediaTransform,
  HfObjectPosition,
  HfVideoClipSpec,
} from "@/hf-videos/libs/composition-spec"

export interface CompilerClipInput {
  id: string
  clipKey: string
  name: string
  type:
    | "video"
    | "audio"
    | "image"
    | "motion-graphic"
    | "three-scene"
    | "registry-block"
  startTime: number
  startAnchor?: string | null
  durationSeconds: number
  zIndex: number
  parallaxDepth: number
  trackIndex: number
  trackParallaxFactor?: number
  /** Extra seconds the clip stays on screen under an incoming transition. */
  holdSeconds?: number
  /** Whether the clip's sound fades out across `holdSeconds` instead of stopping at the cut. */
  holdAudio?: boolean
}

export function clipScreenSeconds(clip: CompilerClipInput): number {
  return Number((clip.durationSeconds + (clip.holdSeconds ?? 0)).toFixed(3))
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
}

export function escapeSingleQuotedJson(value: unknown): string {
  return JSON.stringify(value).replace(/'/g, "&#39;")
}

export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
}

export function resolveStartAttr(clip: CompilerClipInput): string {
  if (clip.startAnchor && clip.startAnchor.trim().length > 0) {
    return clip.startAnchor.trim()
  }
  return String(Number(clip.startTime.toFixed(3)))
}

function buildObjectPositionCss(pos?: HfObjectPosition): string {
  if (!pos) return ""
  const x = Number((pos.xPercent ?? 50).toFixed(2))
  const y = Number((pos.yPercent ?? 50).toFixed(2))
  return `object-position: ${x}% ${y}%;`
}

function buildClipPathCss(crop?: HfCropInsets, mask?: HfMediaMask): string {
  if (mask && mask.shape && mask.shape !== "none") {
    switch (mask.shape) {
      case "circle":
        return "clip-path: circle(50% at 50% 50%);"
      case "ellipse":
        return "clip-path: ellipse(48% 42% at 50% 50%);"
      case "diamond":
        return "clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);"
      case "hexagon":
        return "clip-path: polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%);"
      case "octagon":
        return "clip-path: polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%);"
      case "star":
        return "clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%);"
      case "diagonal-split":
        return "clip-path: polygon(0% 0%, 100% 0%, 75% 100%, 0% 100%);"
      case "custom-polygon":
        if (mask.polygonPoints && mask.polygonPoints.trim().length > 0) {
          return `clip-path: polygon(${mask.polygonPoints.trim()});`
        }
        break
      default:
        break
    }
  }

  if (crop) {
    const t = Number((crop.top ?? 0).toFixed(2))
    const r = Number((crop.right ?? 0).toFixed(2))
    const b = Number((crop.bottom ?? 0).toFixed(2))
    const l = Number((crop.left ?? 0).toFixed(2))
    const round =
      crop.roundness && crop.roundness > 0 ? ` round ${crop.roundness}px` : ""
    if (t > 0 || r > 0 || b > 0 || l > 0 || round) {
      return `clip-path: inset(${t}% ${r}% ${b}% ${l}%${round});`
    }
  }

  return ""
}

function buildSoftMaskCss(mask?: HfMediaMask): string {
  if (!mask) return ""
  const hasFeather = mask.featherPx != null && mask.featherPx > 0
  if (
    mask.shape === "radial-fade" ||
    (hasFeather && mask.shape !== "linear-fade")
  ) {
    const feather = mask.featherPx ?? 48
    const stop = Math.max(25, Math.min(90, Math.round(88 - feather * 0.3)))
    const grad = mask.invert
      ? `radial-gradient(circle at 50% 50%, transparent ${stop}%, black 100%)`
      : `radial-gradient(circle at 50% 50%, black ${stop}%, transparent 100%)`
    return `mask-image: ${grad}; -webkit-mask-image: ${grad};`
  }

  if (mask.shape === "linear-fade") {
    const grad = mask.invert
      ? "linear-gradient(180deg, transparent 0%, black 35%, black 100%)"
      : "linear-gradient(180deg, black 0%, black 65%, transparent 100%)"
    return `mask-image: ${grad}; -webkit-mask-image: ${grad};`
  }

  return ""
}

function buildBlendModeCss(blendMode?: HfBlendMode): string {
  if (!blendMode || blendMode === "normal") return ""
  return `mix-blend-mode: ${blendMode};`
}

function compileColorGradingAndFilters(
  safeId: string,
  filter?: HfMediaFilter,
  colorGrading?: HfColorGrading,
): {
  gradingAttr: string
  filterCss: string
  svgDefs: string[]
  overlayHtml: string[]
  overlayCss: string[]
} {
  const svgDefs: string[] = []
  const overlayHtml: string[] = []
  const overlayCss: string[] = []
  const cssFilterParts: string[] = []

  let gradingAttr = ""
  if (colorGrading) {
    const corePayload: Record<string, unknown> = {}
    if (colorGrading.preset) corePayload.preset = colorGrading.preset
    if (colorGrading.intensity != null) {
      corePayload.intensity = colorGrading.intensity
    }
    if (colorGrading.lut) corePayload.lut = colorGrading.lut
    if (colorGrading.adjust) corePayload.adjust = colorGrading.adjust
    if (Object.keys(corePayload).length > 0) {
      gradingAttr = ` data-color-grading='${escapeSingleQuotedJson(corePayload)}'`
    }

    const fx = colorGrading.effects
    const details = colorGrading.details
    const svgPrimitives: string[] = []
    let currentIn = "SourceGraphic"

    if (fx?.pixelate && fx.pixelate > 0) {
      const radius = Math.max(1, Math.round(fx.pixelate * 8))
      svgPrimitives.push(
        `<feMorphology in="${currentIn}" operator="dilate" radius="${radius}" result="pxOut" />`,
      )
      currentIn = "pxOut"
    }

    if (fx?.kuwahara && fx.kuwahara > 0) {
      const radius = Math.max(1, Math.round(fx.kuwahara * 4))
      svgPrimitives.push(
        `<feMorphology in="${currentIn}" operator="erode" radius="${radius}" result="kuwaErode" />`,
        `<feGaussianBlur in="kuwaErode" stdDeviation="${(fx.kuwahara * 1.5).toFixed(1)}" result="kuwaOut" />`,
      )
      currentIn = "kuwaOut"
    }

    if (fx?.dither && fx.dither > 0) {
      svgPrimitives.push(
        `<feComponentTransfer in="${currentIn}" result="ditherOut">` +
          `<feFuncR type="discrete" tableValues="0 0.25 0.5 0.75 1" />` +
          `<feFuncG type="discrete" tableValues="0 0.25 0.5 0.75 1" />` +
          `<feFuncB type="discrete" tableValues="0 0.25 0.5 0.75 1" />` +
          `</feComponentTransfer>`,
      )
      currentIn = "ditherOut"
    }

    if (fx?.chromaticAberration && fx.chromaticAberration > 0) {
      const shift = Number((fx.chromaticAberration * 10).toFixed(1))
      svgPrimitives.push(
        `<feOffset in="${currentIn}" dx="${shift}" dy="0" result="caR" />`,
        `<feColorMatrix in="caR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="caRed" />`,
        `<feOffset in="${currentIn}" dx="${-shift}" dy="0" result="caB" />`,
        `<feColorMatrix in="caB" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="caCyan" />`,
        `<feBlend mode="screen" in="caRed" in2="caCyan" result="caOut" />`,
      )
      currentIn = "caOut"
    }

    const bloomAmount = (fx?.bloom ?? 0) + (details?.halation ?? 0) * 0.8
    if (bloomAmount > 0) {
      const stdDev = Number(Math.max(2, bloomAmount * 8).toFixed(1))
      svgPrimitives.push(
        `<feGaussianBlur in="${currentIn}" stdDeviation="${stdDev}" result="bloomBlur" />`,
        `<feMerge result="bloomOut"><feMergeNode in="${currentIn}" /><feMergeNode in="bloomBlur" /></feMerge>`,
      )
      currentIn = "bloomOut"
    }

    if (svgPrimitives.length > 0) {
      const fxId = `${safeId}-postfx`
      svgDefs.push(
        `<filter id="${fxId}" x="-10%" y="-10%" width="120%" height="120%">${svgPrimitives.join("")}</filter>`,
      )
      cssFilterParts.push(`url(#${fxId})`)
    }
  }

  if (filter) {
    if (filter.blurPx != null && filter.blurPx > 0) {
      cssFilterParts.push(`blur(${filter.blurPx}px)`)
    }
    if (filter.brightness != null) {
      cssFilterParts.push(`brightness(${filter.brightness})`)
    }
    if (filter.contrast != null) {
      cssFilterParts.push(`contrast(${filter.contrast})`)
    }
    if (filter.saturate != null) {
      cssFilterParts.push(`saturate(${filter.saturate})`)
    }
    if (filter.hueRotateDeg != null) {
      cssFilterParts.push(`hue-rotate(${filter.hueRotateDeg}deg)`)
    }
    if (filter.grayscale != null && filter.grayscale > 0) {
      cssFilterParts.push(`grayscale(${filter.grayscale})`)
    }
    if (filter.sepia != null && filter.sepia > 0) {
      cssFilterParts.push(`sepia(${filter.sepia})`)
    }
    if (filter.dropShadow) {
      cssFilterParts.push(`drop-shadow(${filter.dropShadow})`)
    }
  }

  const filterCss =
    cssFilterParts.length > 0 ? `filter: ${cssFilterParts.join(" ")};` : ""

  return {
    gradingAttr,
    filterCss,
    svgDefs,
    overlayHtml,
    overlayCss,
  }
}

/** HyperFrames reads volume automation from GSAP `volume` tweens on the media element. */
function compileVolumeGsap(
  clip: CompilerClipInput,
  spec: { volume?: number; fadeIn?: number; fadeOut?: number },
): string[] {
  const target = `#${escapeHtmlAttr(clip.clipKey)}`
  const volume = Number(Math.min(1, spec.volume ?? 1).toFixed(3))
  const start = clip.startTime
  const cut = start + clip.durationSeconds
  const hold = clip.holdSeconds ?? 0
  const at = (seconds: number) => Number(seconds.toFixed(3))
  const lines: string[] = []

  const fadeIn = Math.min(spec.fadeIn ?? 0, clip.durationSeconds / 2)
  if (fadeIn > 0) {
    lines.push(
      `  tl.fromTo("${target}", { volume: 0 }, { volume: ${volume}, duration: ${at(fadeIn)}, ease: "none", immediateRender: false }, ${at(start)});`,
    )
  }

  if (hold > 0 && clip.holdAudio) {
    lines.push(
      `  tl.fromTo("${target}", { volume: ${volume} }, { volume: 0, duration: ${at(hold)}, ease: "none", immediateRender: false }, ${at(cut)});`,
    )
    return lines
  }

  const fadeOut = Math.min(spec.fadeOut ?? 0, clip.durationSeconds / 2)
  if (fadeOut > 0) {
    lines.push(
      `  tl.fromTo("${target}", { volume: ${volume} }, { volume: 0, duration: ${at(fadeOut)}, ease: "none", immediateRender: false }, ${at(cut - fadeOut)});`,
    )
  } else if (hold > 0) {
    lines.push(`  tl.set("${target}", { volume: 0 }, ${at(cut)});`)
  }
  return lines
}

function compileMediaEnterExitGsap(input: {
  targetSelector: string
  clipStartSec: number
  clipDurationSec: number
  baseOpacity: number
  transform?: HfMediaTransform
  enter?: HfMediaEnter
  exit?: HfMediaExit
  kenBurns?: "none" | "zoom-in" | "zoom-out" | "pan-left" | "pan-right"
  kenBurnsDurationSec?: number
}): string[] {
  const {
    targetSelector,
    clipStartSec,
    clipDurationSec,
    baseOpacity,
    transform,
    enter,
    exit,
    kenBurns,
    kenBurnsDurationSec = clipDurationSec,
  } = input

  const lines: string[] = []
  const baseScaleX = transform?.scaleX ?? 1
  const baseScaleY = transform?.scaleY ?? 1
  const baseRot = transform?.rotation ?? 0
  const baseSkewX = transform?.skewX ?? 0
  const baseSkewY = transform?.skewY ?? 0

  const hasTransform =
    baseScaleX !== 1 ||
    baseScaleY !== 1 ||
    baseRot !== 0 ||
    baseSkewX !== 0 ||
    baseSkewY !== 0

  if (hasTransform) {
    lines.push(
      `  tl.set("${targetSelector}", { rotation: ${baseRot}, scaleX: ${baseScaleX}, scaleY: ${baseScaleY}, skewX: ${baseSkewX}, skewY: ${baseSkewY} }, ${clipStartSec});`,
    )
  }

  // Ken Burns continuous motion (for images)
  if (kenBurns && kenBurns !== "none") {
    if (kenBurns === "zoom-in") {
      lines.push(
        `  tl.fromTo("${targetSelector}", { scale: 1 }, { scale: 1.12, duration: ${kenBurnsDurationSec}, ease: "none", overwrite: "auto" }, ${clipStartSec});`,
      )
    } else if (kenBurns === "zoom-out") {
      lines.push(
        `  tl.fromTo("${targetSelector}", { scale: 1.12 }, { scale: 1, duration: ${kenBurnsDurationSec}, ease: "none", overwrite: "auto" }, ${clipStartSec});`,
      )
    } else if (kenBurns === "pan-left") {
      lines.push(
        `  tl.fromTo("${targetSelector}", { scale: 1.12, xPercent: 4 }, { scale: 1.12, xPercent: -4, duration: ${kenBurnsDurationSec}, ease: "none", overwrite: "auto" }, ${clipStartSec});`,
      )
    } else if (kenBurns === "pan-right") {
      lines.push(
        `  tl.fromTo("${targetSelector}", { scale: 1.12, xPercent: -4 }, { scale: 1.12, xPercent: 4, duration: ${kenBurnsDurationSec}, ease: "none", overwrite: "auto" }, ${clipStartSec});`,
      )
    }
  }

  // Enter transition
  const enterPreset = enter?.preset ?? "none"
  const enterDur = Number(
    Math.min(enter?.duration ?? 0.5, clipDurationSec * 0.45).toFixed(3),
  )
  const enterEase = enter?.ease ?? "power3.out"

  if (enterPreset !== "none") {
    switch (enterPreset) {
      case "fade":
        lines.push(
          `  tl.fromTo("${targetSelector}", { opacity: 0 }, { opacity: ${baseOpacity}, duration: ${enterDur}, ease: "${enterEase}", overwrite: "auto" }, ${clipStartSec});`,
        )
        break
      case "scale-in":
        lines.push(
          `  tl.fromTo("${targetSelector}", { opacity: 0, scale: 1.08 }, { opacity: ${baseOpacity}, scale: 1, duration: ${enterDur}, ease: "${enterEase}", overwrite: "auto" }, ${clipStartSec});`,
        )
        break
      case "slide-up":
        lines.push(
          `  tl.fromTo("${targetSelector}", { opacity: 0, y: 48 }, { opacity: ${baseOpacity}, y: 0, duration: ${enterDur}, ease: "${enterEase}", overwrite: "auto" }, ${clipStartSec});`,
        )
        break
      case "slide-down":
        lines.push(
          `  tl.fromTo("${targetSelector}", { opacity: 0, y: -48 }, { opacity: ${baseOpacity}, y: 0, duration: ${enterDur}, ease: "${enterEase}", overwrite: "auto" }, ${clipStartSec});`,
        )
        break
      case "slide-left":
        lines.push(
          `  tl.fromTo("${targetSelector}", { opacity: 0, x: 64 }, { opacity: ${baseOpacity}, x: 0, duration: ${enterDur}, ease: "${enterEase}", overwrite: "auto" }, ${clipStartSec});`,
        )
        break
      case "slide-right":
        lines.push(
          `  tl.fromTo("${targetSelector}", { opacity: 0, x: -64 }, { opacity: ${baseOpacity}, x: 0, duration: ${enterDur}, ease: "${enterEase}", overwrite: "auto" }, ${clipStartSec});`,
        )
        break
      case "blur-in":
        lines.push(
          `  tl.fromTo("${targetSelector}", { opacity: 0, filter: "blur(16px)" }, { opacity: ${baseOpacity}, filter: "blur(0px)", duration: ${enterDur}, ease: "${enterEase}", overwrite: "auto" }, ${clipStartSec});`,
        )
        break
      case "wipe-left":
        lines.push(
          `  tl.fromTo("${targetSelector}", { opacity: ${baseOpacity}, clipPath: "inset(0 100% 0 0)" }, { opacity: ${baseOpacity}, clipPath: "inset(0 0% 0 0)", duration: ${enterDur}, ease: "${enterEase}", overwrite: "auto" }, ${clipStartSec});`,
        )
        break
      case "wipe-up":
        lines.push(
          `  tl.fromTo("${targetSelector}", { opacity: ${baseOpacity}, clipPath: "inset(100% 0 0 0)" }, { opacity: ${baseOpacity}, clipPath: "inset(0% 0 0 0)", duration: ${enterDur}, ease: "${enterEase}", overwrite: "auto" }, ${clipStartSec});`,
        )
        break
      case "iris-in":
        lines.push(
          `  tl.fromTo("${targetSelector}", { opacity: ${baseOpacity}, clipPath: "circle(0% at 50% 50%)" }, { opacity: ${baseOpacity}, clipPath: "circle(100% at 50% 50%)", duration: ${enterDur}, ease: "${enterEase}", overwrite: "auto" }, ${clipStartSec});`,
        )
        break
    }
  }

  // Exit transition
  const exitPreset = exit?.preset ?? "none"
  if (exitPreset !== "none" && clipDurationSec > 0.3) {
    const exitDur = Number(
      Math.min(exit?.duration ?? 0.4, clipDurationSec * 0.4).toFixed(3),
    )
    const exitStart = Number(
      Math.max(
        clipStartSec + (enterPreset !== "none" ? enterDur : 0) + 0.05,
        clipStartSec + clipDurationSec - exitDur - 0.08,
      ).toFixed(3),
    )
    const exitEnd = Number((exitStart + exitDur).toFixed(3))
    const exitEase = exit?.ease ?? "power2.in"

    switch (exitPreset) {
      case "fade":
        lines.push(
          `  tl.to("${targetSelector}", { opacity: 0, duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
        )
        break
      case "scale-out":
        lines.push(
          `  tl.to("${targetSelector}", { opacity: 0, scale: 0.9, duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
        )
        break
      case "slide-down":
        lines.push(
          `  tl.to("${targetSelector}", { opacity: 0, y: 48, duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
        )
        break
      case "slide-up":
        lines.push(
          `  tl.to("${targetSelector}", { opacity: 0, y: -48, duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
        )
        break
      case "slide-left":
        lines.push(
          `  tl.to("${targetSelector}", { opacity: 0, x: -64, duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
        )
        break
      case "slide-right":
        lines.push(
          `  tl.to("${targetSelector}", { opacity: 0, x: 64, duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
        )
        break
      case "blur-out":
        lines.push(
          `  tl.to("${targetSelector}", { opacity: 0, filter: "blur(16px)", duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
        )
        break
      case "wipe-right":
        lines.push(
          `  tl.to("${targetSelector}", { opacity: 0, clipPath: "inset(0 0 0 100%)", duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
        )
        break
      case "iris-out":
        lines.push(
          `  tl.to("${targetSelector}", { opacity: 0, clipPath: "circle(0% at 50% 50%)", duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
        )
        break
    }

    // Holding at opacity 0 satisfies gsap_exit_missing_hard_kill. Setting
    // visibility would hide the element for the whole clip: see the exit hold
    // in compile-motion-graphic.ts.
    lines.push(`  tl.set("${targetSelector}", { opacity: 0 }, ${exitEnd});`)
  }

  return lines
}

export function compileVideoClip(
  clip: CompilerClipInput,
  spec: HfVideoClipSpec,
  laneIndex: number,
): { html: string; css: string; gsapLines: string[]; svgDefs: string[] } {
  const safeId = escapeHtmlAttr(clip.clipKey)
  const startAttr = escapeHtmlAttr(resolveStartAttr(clip))
  const durAttr = clipScreenSeconds(clip)

  const attrs: string[] = [
    `id="${safeId}"`,
    `src="${escapeHtmlAttr(spec.src)}"`,
    `data-start="${startAttr}"`,
    `data-duration="${durAttr}"`,
    `data-track-index="${laneIndex}"`,
    `playsinline`,
  ]

  if (spec.hasAudio) {
    attrs.push(`data-has-audio="true"`)
  } else {
    attrs.push(`muted`)
  }

  if (spec.mediaStart != null && spec.mediaStart > 0) {
    attrs.push(`data-media-start="${Number(spec.mediaStart.toFixed(3))}"`)
  }
  if (spec.volume != null && spec.volume !== 1) {
    attrs.push(`data-volume="${Number(spec.volume.toFixed(3))}"`)
  }
  if (spec.fadeIn != null && spec.fadeIn > 0) {
    attrs.push(`data-fade-in="${Number(spec.fadeIn.toFixed(3))}"`)
  }
  if (spec.fadeOut != null && spec.fadeOut > 0) {
    attrs.push(`data-fade-out="${Number(spec.fadeOut.toFixed(3))}"`)
  }
  if (spec.speedRamp && spec.speedRamp.length > 0) {
    const automationPayload = {
      version: 1,
      lanes: [
        {
          target: "rate",
          points: spec.speedRamp,
        },
      ],
    }
    attrs.push(`data-automation='${escapeSingleQuotedJson(automationPayload)}'`)
  }

  const { gradingAttr, filterCss, svgDefs } = compileColorGradingAndFilters(
    safeId,
    spec.filter,
    spec.colorGrading,
  )
  if (gradingAttr) {
    attrs.push(gradingAttr.trim())
  }

  const layoutCss = spec.layout
    ? `left: ${spec.layout.x}px; top: ${spec.layout.y}px; width: ${spec.layout.width}px; height: ${spec.layout.height}px;`
    : `inset: 0; width: 100%; height: 100%;`

  const radiusCss =
    spec.borderRadius && spec.borderRadius > 0
      ? `border-radius: ${spec.borderRadius}px;`
      : ""

  const objPosCss = buildObjectPositionCss(spec.objectPosition)
  const clipPathCss = buildClipPathCss(spec.crop, spec.mask)
  const softMaskCss = buildSoftMaskCss(spec.mask)
  const blendCss = buildBlendModeCss(spec.blendMode)

  const css = `#${safeId} { position: absolute; ${layoutCss} object-fit: ${spec.fit ?? "cover"}; ${objPosCss} opacity: ${spec.opacity ?? 1}; z-index: ${clip.zIndex}; ${radiusCss} ${clipPathCss} ${softMaskCss} ${blendCss} ${filterCss} }`

  const startSec = Number(clip.startTime.toFixed(3))
  const durSec = Number(clip.durationSeconds.toFixed(3))
  const gsapLines = compileMediaEnterExitGsap({
    targetSelector: `#${safeId}`,
    clipStartSec: startSec,
    clipDurationSec: durSec,
    baseOpacity: spec.opacity ?? 1,
    transform: spec.transform,
    enter: spec.enter,
    exit: spec.exit,
  })
  if (spec.hasAudio) gsapLines.push(...compileVolumeGsap(clip, spec))

  return {
    html: `<video ${attrs.join(" ")}></video>`,
    css,
    gsapLines,
    svgDefs,
  }
}

export function compileAudioClip(
  clip: CompilerClipInput,
  spec: HfAudioClipSpec,
  laneIndex: number,
): { html: string; gsapLines: string[] } {
  const safeId = escapeHtmlAttr(clip.clipKey)
  const startAttr = escapeHtmlAttr(resolveStartAttr(clip))
  const durAttr = clipScreenSeconds(clip)

  const attrs: string[] = [
    `id="${safeId}"`,
    `src="${escapeHtmlAttr(spec.src)}"`,
    `data-start="${startAttr}"`,
    `data-duration="${durAttr}"`,
    `data-track-index="${laneIndex}"`,
  ]

  if (spec.mediaStart != null && spec.mediaStart > 0) {
    attrs.push(`data-media-start="${Number(spec.mediaStart.toFixed(3))}"`)
  }
  if (spec.volume != null && spec.volume !== 1) {
    attrs.push(`data-volume="${Number(spec.volume.toFixed(3))}"`)
  }
  if (spec.fadeIn != null && spec.fadeIn > 0) {
    attrs.push(`data-fade-in="${Number(spec.fadeIn.toFixed(3))}"`)
  }
  if (spec.fadeOut != null && spec.fadeOut > 0) {
    attrs.push(`data-fade-out="${Number(spec.fadeOut.toFixed(3))}"`)
  }
  if (spec.speedRamp && spec.speedRamp.length > 0) {
    const automationPayload = {
      version: 1,
      lanes: [
        {
          target: "rate",
          points: spec.speedRamp,
        },
      ],
    }
    attrs.push(`data-automation='${escapeSingleQuotedJson(automationPayload)}'`)
  }

  return {
    html: `<audio ${attrs.join(" ")}></audio>`,
    gsapLines: compileVolumeGsap(clip, spec),
  }
}

export function compileImageClip(
  clip: CompilerClipInput,
  spec: HfImageClipSpec,
  laneIndex: number,
): { html: string; css: string; gsapLines: string[]; svgDefs: string[] } {
  const safeId = escapeHtmlAttr(clip.clipKey)
  const innerId = `${safeId}-img`
  const startAttr = escapeHtmlAttr(resolveStartAttr(clip))
  const durAttr = clipScreenSeconds(clip)

  const layoutCss = spec.layout
    ? `left: ${spec.layout.x}px; top: ${spec.layout.y}px; width: ${spec.layout.width}px; height: ${spec.layout.height}px;`
    : `inset: 0; width: 100%; height: 100%;`

  const radiusCss =
    spec.borderRadius && spec.borderRadius > 0
      ? `border-radius: ${spec.borderRadius}px; overflow: hidden;`
      : "overflow: hidden;"

  const objPosCss = buildObjectPositionCss(spec.objectPosition)
  const clipPathCss = buildClipPathCss(spec.crop, spec.mask)
  const softMaskCss = buildSoftMaskCss(spec.mask)
  const blendCss = buildBlendModeCss(spec.blendMode)

  const { gradingAttr, filterCss, svgDefs } = compileColorGradingAndFilters(
    innerId,
    spec.filter,
    spec.colorGrading,
  )

  const extraOverlays: string[] = []
  const extraOverlayCss: string[] = []
  if (
    spec.colorGrading?.effects?.scanlines &&
    spec.colorGrading.effects.scanlines > 0
  ) {
    const scanId = `${safeId}-scanlines`
    const op = Number(
      Math.min(0.85, spec.colorGrading.effects.scanlines * 0.5).toFixed(2),
    )
    extraOverlays.push(`  <div id="${scanId}"></div>`)
    extraOverlayCss.push(
      `#${scanId} { position: absolute; inset: 0; background: repeating-linear-gradient(180deg, transparent 0px, transparent 2px, rgba(0,0,0,${op}) 2px, rgba(0,0,0,${op}) 4px); pointer-events: none; }`,
    )
  }
  if (
    spec.colorGrading?.details?.vignette &&
    spec.colorGrading.details.vignette > 0
  ) {
    const vigId = `${safeId}-vignette`
    const vigOp = Number(
      Math.min(0.9, spec.colorGrading.details.vignette * 0.75).toFixed(2),
    )
    extraOverlays.push(`  <div id="${vigId}"></div>`)
    extraOverlayCss.push(
      `#${vigId} { position: absolute; inset: 0; background: radial-gradient(circle at center, transparent 48%, rgba(0,0,0,${vigOp}) 100%); pointer-events: none; }`,
    )
  }

  const html = `<div id="${safeId}" class="clip" data-start="${startAttr}" data-duration="${durAttr}" data-track-index="${laneIndex}">
  <img id="${innerId}" src="${escapeHtmlAttr(spec.src)}" alt="${escapeHtmlAttr(clip.name)}"${gradingAttr} />${extraOverlays.length > 0 ? `\n${extraOverlays.join("\n")}` : ""}
</div>`

  const css = [
    `#${safeId} { position: absolute; ${layoutCss} z-index: ${clip.zIndex}; ${radiusCss} ${clipPathCss} ${softMaskCss} ${blendCss} }`,
    `#${innerId} { width: 100%; height: 100%; object-fit: ${spec.fit ?? "cover"}; ${objPosCss} opacity: ${spec.opacity ?? 1}; display: block; ${filterCss} }`,
    ...extraOverlayCss,
  ].join("\n")

  const startSec = Number(clip.startTime.toFixed(3))
  const durSec = Number(clip.durationSeconds.toFixed(3))
  const gsapLines = compileMediaEnterExitGsap({
    targetSelector: `#${innerId}`,
    clipStartSec: startSec,
    clipDurationSec: durSec,
    baseOpacity: spec.opacity ?? 1,
    transform: spec.transform,
    enter: spec.enter,
    exit: spec.exit,
    kenBurns: spec.kenBurns,
    kenBurnsDurationSec: clipScreenSeconds(clip),
  })

  return { html, css, gsapLines, svgDefs }
}
