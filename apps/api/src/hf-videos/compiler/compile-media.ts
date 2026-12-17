import type {
  HfAudioClipSpec,
  HfImageClipSpec,
  HfVideoClipSpec,
} from "../schemas/composition-spec"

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

export function compileVideoClip(
  clip: CompilerClipInput,
  spec: HfVideoClipSpec,
  laneIndex: number,
): { html: string; css: string; gsapLines: string[] } {
  const safeId = escapeHtmlAttr(clip.clipKey)
  const startAttr = escapeHtmlAttr(resolveStartAttr(clip))
  const durAttr = Number(clip.durationSeconds.toFixed(3))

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
  if (spec.colorGrading) {
    attrs.push(
      `data-color-grading='${escapeSingleQuotedJson(spec.colorGrading)}'`,
    )
  }

  const layoutCss = spec.layout
    ? `left: ${spec.layout.x}px; top: ${spec.layout.y}px; width: ${spec.layout.width}px; height: ${spec.layout.height}px;`
    : `inset: 0; width: 100%; height: 100%;`

  const radiusCss =
    spec.borderRadius && spec.borderRadius > 0
      ? `border-radius: ${spec.borderRadius}px;`
      : ""

  const css = `#${safeId} { position: absolute; ${layoutCss} object-fit: ${spec.fit ?? "cover"}; opacity: ${spec.opacity ?? 1}; z-index: ${clip.zIndex}; ${radiusCss} }`

  const gsapLines: string[] = []
  const startSec = Number(clip.startTime.toFixed(3))
  const enterPreset = spec.enter?.preset ?? "none"
  if (enterPreset !== "none") {
    const enterDur = Math.min(
      spec.enter?.duration ?? 0.5,
      clip.durationSeconds * 0.5,
    )
    const ease = spec.enter?.ease ?? "power3.out"
    if (enterPreset === "fade") {
      gsapLines.push(
        `  tl.fromTo("#${safeId}", { opacity: 0 }, { opacity: ${spec.opacity ?? 1}, duration: ${enterDur.toFixed(3)}, ease: "${ease}" }, ${startSec});`,
      )
    } else if (enterPreset === "scale-in") {
      gsapLines.push(
        `  tl.fromTo("#${safeId}", { opacity: 0, scale: 1.08 }, { opacity: ${spec.opacity ?? 1}, scale: 1, duration: ${enterDur.toFixed(3)}, ease: "${ease}" }, ${startSec});`,
      )
    } else if (enterPreset === "slide-up") {
      gsapLines.push(
        `  tl.fromTo("#${safeId}", { opacity: 0, y: 48 }, { opacity: ${spec.opacity ?? 1}, y: 0, duration: ${enterDur.toFixed(3)}, ease: "${ease}" }, ${startSec});`,
      )
    } else if (enterPreset === "slide-left") {
      gsapLines.push(
        `  tl.fromTo("#${safeId}", { opacity: 0, x: 64 }, { opacity: ${spec.opacity ?? 1}, x: 0, duration: ${enterDur.toFixed(3)}, ease: "${ease}" }, ${startSec});`,
      )
    }
  }

  return {
    html: `<video ${attrs.join(" ")}></video>`,
    css,
    gsapLines,
  }
}

export function compileAudioClip(
  clip: CompilerClipInput,
  spec: HfAudioClipSpec,
  laneIndex: number,
): { html: string } {
  const safeId = escapeHtmlAttr(clip.clipKey)
  const startAttr = escapeHtmlAttr(resolveStartAttr(clip))
  const durAttr = Number(clip.durationSeconds.toFixed(3))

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
  }
}

export function compileImageClip(
  clip: CompilerClipInput,
  spec: HfImageClipSpec,
  laneIndex: number,
): { html: string; css: string; gsapLines: string[] } {
  const safeId = escapeHtmlAttr(clip.clipKey)
  const innerId = `${safeId}-img`
  const startAttr = escapeHtmlAttr(resolveStartAttr(clip))
  const durAttr = Number(clip.durationSeconds.toFixed(3))

  const layoutCss = spec.layout
    ? `left: ${spec.layout.x}px; top: ${spec.layout.y}px; width: ${spec.layout.width}px; height: ${spec.layout.height}px;`
    : `inset: 0; width: 100%; height: 100%;`

  const radiusCss =
    spec.borderRadius && spec.borderRadius > 0
      ? `border-radius: ${spec.borderRadius}px; overflow: hidden;`
      : "overflow: hidden;"

  const gradingAttr = spec.colorGrading
    ? ` data-color-grading='${escapeSingleQuotedJson(spec.colorGrading)}'`
    : ""

  const html = `<div id="${safeId}" class="clip" data-start="${startAttr}" data-duration="${durAttr}" data-track-index="${laneIndex}">
  <img id="${innerId}" src="${escapeHtmlAttr(spec.src)}" alt="${escapeHtmlAttr(clip.name)}"${gradingAttr} />
</div>`

  const css = [
    `#${safeId} { position: absolute; ${layoutCss} z-index: ${clip.zIndex}; ${radiusCss} }`,
    `#${innerId} { width: 100%; height: 100%; object-fit: ${spec.fit ?? "cover"}; opacity: ${spec.opacity ?? 1}; display: block; }`,
  ].join("\n")

  const gsapLines: string[] = []
  const startSec = Number(clip.startTime.toFixed(3))
  const durSec = Number(clip.durationSeconds.toFixed(3))

  if (spec.kenBurns === "zoom-in") {
    gsapLines.push(
      `  tl.fromTo("#${innerId}", { scale: 1 }, { scale: 1.12, duration: ${durSec}, ease: "none" }, ${startSec});`,
    )
  } else if (spec.kenBurns === "zoom-out") {
    gsapLines.push(
      `  tl.fromTo("#${innerId}", { scale: 1.12 }, { scale: 1, duration: ${durSec}, ease: "none" }, ${startSec});`,
    )
  } else if (spec.kenBurns === "pan-left") {
    gsapLines.push(
      `  tl.fromTo("#${innerId}", { scale: 1.12, xPercent: 4 }, { scale: 1.12, xPercent: -4, duration: ${durSec}, ease: "none" }, ${startSec});`,
    )
  } else if (spec.kenBurns === "pan-right") {
    gsapLines.push(
      `  tl.fromTo("#${innerId}", { scale: 1.12, xPercent: -4 }, { scale: 1.12, xPercent: 4, duration: ${durSec}, ease: "none" }, ${startSec});`,
    )
  }

  return { html, css, gsapLines }
}
