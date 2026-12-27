import type {
  HfMotionElement,
  HfMotionGraphicClipSpec,
  HfStyleTokens,
} from "@/hf-videos/libs/composition-spec"
import {
  type CompilerClipInput,
  clipScreenSeconds,
  escapeHtmlAttr,
  escapeHtmlText,
  resolveStartAttr,
} from "./compile-media"

const GENERIC_FONT_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "inherit",
  "initial",
  "unset",
])

export function normalizePrimaryFontFamily(
  raw: string | undefined,
  fallback = "Space Grotesk",
): string {
  if (!raw) return fallback
  for (const part of raw.split(",")) {
    const cleaned = part.replace(/['"]/g, "").trim()
    if (cleaned && !GENERIC_FONT_FAMILIES.has(cleaned.toLowerCase())) {
      return cleaned
    }
  }
  return fallback
}

function buildElementCss(
  domId: string,
  el: HfMotionElement,
  styleTokens: HfStyleTokens,
): string {
  const s = el.style ?? {}
  const rules: string[] = [
    "position: absolute",
    `left: ${Number(el.x.toFixed(2))}px`,
    `top: ${Number(el.y.toFixed(2))}px`,
    `z-index: ${el.zIndex ?? 1}`,
  ]

  if (el.width != null) rules.push(`width: ${Number(el.width.toFixed(2))}px`)
  if (el.height != null) rules.push(`height: ${Number(el.height.toFixed(2))}px`)

  const defaultFont =
    el.type === "counter" || el.type === "badge"
      ? styleTokens.monoFont
      : styleTokens.displayFont
  const fontFamily = normalizePrimaryFontFamily(
    s.fontFamily ?? defaultFont,
    normalizePrimaryFontFamily(defaultFont, "Space Grotesk"),
  )
  rules.push(`font-family: '${fontFamily}', sans-serif`)

  if (s.fontSize != null) {
    rules.push(`font-size: ${s.fontSize}px`)
  } else if (el.type === "text") {
    rules.push(`font-size: 72px`)
  } else if (el.type === "badge") {
    rules.push(`font-size: 16px`)
  } else if (el.type === "counter") {
    rules.push(`font-size: 64px`)
    rules.push(`font-variant-numeric: tabular-nums`)
  }

  rules.push(
    `font-weight: ${s.fontWeight ?? (el.type === "badge" ? 600 : 700)}`,
  )
  rules.push(`color: ${s.color ?? styleTokens.textColor}`)

  if (s.letterSpacing) rules.push(`letter-spacing: ${s.letterSpacing}`)
  if (s.lineHeight != null) rules.push(`line-height: ${s.lineHeight}`)
  if (s.textTransform && s.textTransform !== "none") {
    rules.push(`text-transform: ${s.textTransform}`)
  }
  if (s.textAlign) rules.push(`text-align: ${s.textAlign}`)
  if (s.backgroundGradient) {
    rules.push(`background: ${s.backgroundGradient}`)
  } else if (s.backgroundColor) {
    rules.push(`background-color: ${s.backgroundColor}`)
  } else if (el.type === "card" || el.type === "badge") {
    rules.push(`background-color: ${styleTokens.surfaceColor}`)
  }

  if (s.borderWidth != null && s.borderWidth > 0) {
    rules.push(
      `border: ${s.borderWidth}px solid ${s.borderColor ?? "rgba(255,255,255,0.16)"}`,
    )
  } else if (s.borderColor) {
    rules.push(`border: 1px solid ${s.borderColor}`)
  } else if (el.type === "card" || el.type === "badge") {
    rules.push(`border: 1px solid rgba(255, 255, 255, 0.14)`)
  }

  if (s.borderRadius != null) {
    rules.push(`border-radius: ${s.borderRadius}px`)
  } else if (el.type === "badge") {
    rules.push(`border-radius: 999px`)
  } else if (el.type === "card") {
    rules.push(`border-radius: 20px`)
  }

  if (s.backdropBlur != null && s.backdropBlur > 0) {
    rules.push(`backdrop-filter: blur(${s.backdropBlur}px)`)
    rules.push(`-webkit-backdrop-filter: blur(${s.backdropBlur}px)`)
  } else if (el.type === "card" || el.type === "badge") {
    rules.push(`backdrop-filter: blur(16px)`)
    rules.push(`-webkit-backdrop-filter: blur(16px)`)
  }

  if (s.padding) {
    rules.push(`padding: ${s.padding}`)
  } else if (el.type === "badge") {
    rules.push(`padding: 8px 18px`)
  } else if (el.type === "card") {
    rules.push(`padding: 24px 32px`)
  }

  if (s.boxShadow) rules.push(`box-shadow: ${s.boxShadow}`)
  if (el.type === "line") {
    rules.push(`transform-origin: left center`)
  }

  return `#${domId} { ${rules.join("; ")}; }`
}

function buildElementHtml(domId: string, el: HfMotionElement): string {
  const varAttr = el.variableId
    ? ` data-hf-var="${escapeHtmlAttr(el.variableId)}"`
    : ""

  if (el.type === "svg" && el.svgContent) {
    const trimmed = el.svgContent.trim()
    const svgBody = trimmed.startsWith("<svg")
      ? trimmed
      : `<svg viewBox="0 0 ${el.width ?? 200} ${el.height ?? 200}" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">${trimmed}</svg>`
    return `<div id="${domId}"${varAttr}>${svgBody}</div>`
  }

  if (el.type === "counter" && el.counter) {
    const initialFormatted = `${el.counter.prefix ?? ""}${el.counter.from.toFixed(el.counter.decimals ?? 0)}${el.counter.suffix ?? ""}`
    return `<div id="${domId}"${varAttr}>${escapeHtmlText(initialFormatted)}</div>`
  }

  const rawText = el.text ?? ""
  if (el.splitBy === "words" && rawText.trim().length > 0) {
    const words = rawText.trim().split(/\s+/)
    const spans = words
      .map(
        (w, idx) =>
          `<span id="${domId}-w-${idx}" class="${domId}-unit" style="display:inline-block;">${escapeHtmlText(w)}</span>`,
      )
      .join(" ")
    return `<div id="${domId}"${varAttr}>${spans}</div>`
  }

  if (el.splitBy === "chars" && rawText.length > 0) {
    const chars = Array.from(rawText)
    const spans = chars
      .map((ch, idx) =>
        ch === " "
          ? `<span style="display:inline-block;width:0.3em;">&nbsp;</span>`
          : `<span id="${domId}-c-${idx}" class="${domId}-unit" style="display:inline-block;">${escapeHtmlText(ch)}</span>`,
      )
      .join("")
    return `<div id="${domId}"${varAttr}>${spans}</div>`
  }

  return `<div id="${domId}"${varAttr}>${escapeHtmlText(rawText)}</div>`
}

function buildElementGsap(
  domId: string,
  el: HfMotionElement,
  clipStartSec: number,
  clipDurationSec: number,
): string[] {
  const lines: string[] = []
  const anchorVars =
    el.anchor === "top-left"
      ? { xPercent: 0, yPercent: 0 }
      : { xPercent: -50, yPercent: -50 }

  const baseOpacity = el.style?.opacity ?? 1
  const enter = el.enter ?? {
    preset: "fade-up" as const,
    delay: 0,
    duration: 0.65,
    stagger: 0.06,
    distance: 36,
    ease: "power3.out",
  }

  const rawEnterPreset = enter.preset ?? "fade-up"
  const enterPreset =
    rawEnterPreset === "mask-reveal"
      ? "wipe-reveal"
      : rawEnterPreset === "draw-stroke"
        ? "draw-line"
        : rawEnterPreset

  const enterStart = Number((clipStartSec + (enter.delay ?? 0)).toFixed(3))
  const enterDur = Number(
    Math.min(
      enter.duration ?? 0.65,
      Math.max(0.1, clipDurationSec * 0.8),
    ).toFixed(3),
  )
  const dist = enter.distance ?? 36
  const ease = enter.ease ?? "power3.out"
  const isSplit =
    (el.splitBy === "words" || el.splitBy === "chars") &&
    Boolean(el.text && el.text.trim().length > 0)

  // Always position the element root with GSAP (never CSS transform) to satisfy gsap_css_transform_conflict
  lines.push(
    `  tl.set("#${domId}", { xPercent: ${anchorVars.xPercent}, yPercent: ${anchorVars.yPercent}, x: 0, y: 0, scale: 1, rotation: 0, opacity: ${isSplit || enterPreset === "none" ? baseOpacity : 0} }, ${Number(clipStartSec.toFixed(3))});`,
  )

  if (isSplit && enterPreset !== "none") {
    const unitSelector = `.${domId}-unit`
    const staggerVal = Number((enter.stagger ?? 0.05).toFixed(3))
    const fromProps: Record<string, string | number> = { opacity: 0 }
    const toProps: Record<string, string | number> = {
      opacity: baseOpacity,
      duration: enterDur,
      stagger: staggerVal,
      ease,
      overwrite: "auto",
    }
    if (enterPreset === "fade-up") {
      fromProps.y = dist
      toProps.y = 0
    } else if (enterPreset === "fade-down") {
      fromProps.y = -dist
      toProps.y = 0
    } else if (enterPreset === "scale-pop") {
      fromProps.scale = 0.72
      toProps.scale = 1
    } else if (enterPreset === "slide-left") {
      fromProps.x = dist
      toProps.x = 0
    } else if (enterPreset === "slide-right") {
      fromProps.x = -dist
      toProps.x = 0
    } else if (enterPreset === "blur-in") {
      fromProps.scale = 1.06
      fromProps.filter = "blur(14px)"
      toProps.scale = 1
      toProps.filter = "blur(0px)"
    } else if (enterPreset === "wipe-reveal") {
      fromProps.clipPath = "inset(0 100% 0 0)"
      fromProps.opacity = baseOpacity
      toProps.clipPath = "inset(0 0% 0 0)"
    }
    lines.push(
      `  tl.fromTo("${unitSelector}", ${JSON.stringify(fromProps)}, ${JSON.stringify(toProps)}, ${enterStart});`,
    )
  } else if (enterPreset !== "none") {
    const fromProps: Record<string, string | number> = {
      xPercent: anchorVars.xPercent,
      yPercent: anchorVars.yPercent,
      opacity: 0,
    }
    const toProps: Record<string, string | number> = {
      xPercent: anchorVars.xPercent,
      yPercent: anchorVars.yPercent,
      opacity: baseOpacity,
      duration: enterDur,
      ease,
      overwrite: "auto",
    }

    switch (enterPreset) {
      case "fade-up":
        fromProps.y = dist
        toProps.y = 0
        break
      case "fade-down":
        fromProps.y = -dist
        toProps.y = 0
        break
      case "slide-left":
        fromProps.x = dist
        toProps.x = 0
        break
      case "slide-right":
        fromProps.x = -dist
        toProps.x = 0
        break
      case "scale-pop":
        fromProps.scale = 0.82
        toProps.scale = 1
        break
      case "blur-in":
        fromProps.scale = 1.06
        fromProps.filter = "blur(16px)"
        toProps.scale = 1
        toProps.filter = "blur(0px)"
        break
      case "draw-line":
        fromProps.scaleX = 0
        fromProps.opacity = baseOpacity
        toProps.scaleX = 1
        break
      case "wipe-reveal":
        fromProps.clipPath = "inset(0 100% 0 0)"
        fromProps.opacity = baseOpacity
        toProps.clipPath = "inset(0 0% 0 0)"
        break
    }

    lines.push(
      `  tl.fromTo("#${domId}", ${JSON.stringify(fromProps)}, ${JSON.stringify(toProps)}, ${enterStart});`,
    )
  }

  // Counter animation
  if (el.type === "counter" && el.counter) {
    const c = el.counter
    const counterVar = `counter_${domId.replace(/[^a-zA-Z0-9_]/g, "_")}`
    const cDur = Number(
      Math.min(c.duration ?? 1.6, clipDurationSec * 0.85).toFixed(3),
    )
    lines.push(
      `  (function() {`,
      `    var ${counterVar} = { val: ${c.from} };`,
      `    var elNode = document.getElementById("${domId}");`,
      `    tl.fromTo(${counterVar}, { val: ${c.from} }, {`,
      `      val: ${c.to},`,
      `      duration: ${cDur},`,
      `      ease: "${c.ease ?? "expo.out"}",`,
      `      onUpdate: function() {`,
      `        if (elNode) elNode.textContent = ${JSON.stringify(c.prefix ?? "")} + ${counterVar}.val.toFixed(${c.decimals ?? 0}) + ${JSON.stringify(c.suffix ?? "")};`,
      `      }`,
      `    }, ${enterStart});`,
      `  })();`,
    )
  }

  // Idle motion (finite repeat count using Math.floor so gsap_infinite_repeat & gsap_repeat_ceil_overshoot never trigger)
  const rawIdlePreset = el.idle?.preset ?? "none"
  const idlePreset =
    rawIdlePreset === "rotate-slow" ? "spin-slow" : rawIdlePreset
  const enterEnd = enterStart + enterDur
  const exitReserve =
    el.exit && el.exit.preset !== "none"
      ? (el.exit.startBeforeEnd ?? 0.45)
      : 0.1
  const idleWindow = clipStartSec + clipDurationSec - exitReserve - enterEnd

  if (idlePreset !== "none" && idleWindow >= 0.6) {
    const cycleSec = Math.max(0.4, el.idle?.cycleSeconds ?? 2.0)
    const halfCycle = Number((cycleSec / 2).toFixed(3))
    const totalHalfCycles = Math.floor(idleWindow / halfCycle)
    if (totalHalfCycles >= 1) {
      const repeatCount = Math.max(0, totalHalfCycles - 1)
      const amp = el.idle?.amplitude ?? 6
      const idleStart = Number((enterEnd + 0.02).toFixed(3))
      if (idlePreset === "float") {
        lines.push(
          `  tl.to("#${domId}", { y: ${-Math.abs(amp)}, duration: ${halfCycle}, ease: "sine.inOut", yoyo: true, repeat: ${repeatCount}, overwrite: "auto" }, ${idleStart});`,
        )
      } else if (idlePreset === "breathe") {
        lines.push(
          `  tl.to("#${domId}", { scale: 1.03, duration: ${halfCycle}, ease: "sine.inOut", yoyo: true, repeat: ${repeatCount}, overwrite: "auto" }, ${idleStart});`,
        )
      } else if (idlePreset === "pulse") {
        lines.push(
          `  tl.to("#${domId}", { scale: 1.06, duration: ${halfCycle}, ease: "power1.inOut", yoyo: true, repeat: ${repeatCount}, overwrite: "auto" }, ${idleStart});`,
        )
      } else if (idlePreset === "spin-slow") {
        const degPerHalf = Number((Math.max(4, Math.abs(amp)) * 6).toFixed(2))
        lines.push(
          `  tl.to("#${domId}", { rotation: ${degPerHalf}, duration: ${halfCycle}, ease: "sine.inOut", yoyo: true, repeat: ${repeatCount}, overwrite: "auto" }, ${idleStart});`,
        )
      }
    }
  }

  // Exit motion ends slightly before the clip boundary, then holds at opacity 0
  // for gsap_exit_missing_hard_kill. The hold must not set visibility: the
  // runtime plays the timeline once while clips are still hidden, so GSAP would
  // record "hidden" as the start value and restore it on every seek.
  const exitPreset = el.exit?.preset ?? "none"
  if (exitPreset !== "none" && clipDurationSec > 0.6) {
    const exitDur = Number(
      Math.min(el.exit?.duration ?? 0.35, clipDurationSec * 0.35).toFixed(3),
    )
    const exitStart = Number(
      Math.max(
        enterEnd + 0.05,
        clipStartSec + clipDurationSec - exitDur - 0.08,
      ).toFixed(3),
    )
    const exitEnd = Number((exitStart + exitDur).toFixed(3))
    const exitEase = el.exit?.ease ?? "power2.in"

    if (exitPreset === "fade-down") {
      lines.push(
        `  tl.to("#${domId}", { opacity: 0, y: 24, duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
      )
    } else if (exitPreset === "scale-down") {
      lines.push(
        `  tl.to("#${domId}", { opacity: 0, scale: 0.88, duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
      )
    } else if (exitPreset === "slide-out-left") {
      lines.push(
        `  tl.to("#${domId}", { opacity: 0, x: -64, duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
      )
    } else if (exitPreset === "blur-out") {
      lines.push(
        `  tl.to("#${domId}", { opacity: 0, scale: 1.05, filter: "blur(14px)", duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
      )
    } else {
      lines.push(
        `  tl.to("#${domId}", { opacity: 0, duration: ${exitDur}, ease: "${exitEase}", overwrite: "auto" }, ${exitStart});`,
      )
    }
    lines.push(`  tl.set("#${domId}", { opacity: 0 }, ${exitEnd});`)
  }

  return lines
}

export function compileMotionGraphicClip(
  clip: CompilerClipInput,
  spec: HfMotionGraphicClipSpec,
  styleTokens: HfStyleTokens,
  laneIndex: number,
): { html: string; css: string; gsapLines: string[] } {
  const safeClipId = escapeHtmlAttr(clip.clipKey)
  const startAttr = escapeHtmlAttr(resolveStartAttr(clip))
  const durAttr = clipScreenSeconds(clip)
  const clipStartSec = Number(clip.startTime.toFixed(3))
  const clipDurSec = Number(clip.durationSeconds.toFixed(3))

  const cssRules: string[] = []
  const bgRules: string[] = [
    "position: absolute",
    "inset: 0",
    "overflow: hidden",
    `z-index: ${clip.zIndex}`,
  ]
  if (spec.background?.gradient) {
    bgRules.push(`background: ${spec.background.gradient}`)
  } else if (spec.background?.color) {
    bgRules.push(`background-color: ${spec.background.color}`)
  }
  cssRules.push(`#${safeClipId} { ${bgRules.join("; ")}; }`)

  const childHtmlParts: string[] = []

  if (spec.background?.gridPattern) {
    const gridId = `${safeClipId}-bg-grid`
    cssRules.push(
      `#${gridId} { position: absolute; inset: 0; background-image: linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px); background-size: 64px 64px; pointer-events: none; }`,
    )
    childHtmlParts.push(`  <div id="${gridId}"></div>`)
  }

  if (spec.background?.glowOrbs?.length) {
    spec.background.glowOrbs.forEach((orb, idx) => {
      const orbId = `${safeClipId}-orb-${idx}`
      const half = orb.size / 2
      cssRules.push(
        `#${orbId} { position: absolute; left: ${(orb.x - half).toFixed(1)}px; top: ${(orb.y - half).toFixed(1)}px; width: ${orb.size}px; height: ${orb.size}px; border-radius: 50%; background: radial-gradient(circle, ${orb.color} 0%, transparent 70%); opacity: ${orb.opacity ?? 0.22}; pointer-events: none; }`,
      )
      childHtmlParts.push(`  <div id="${orbId}"></div>`)
    })
  }

  const gsapLines: string[] = []

  for (const el of spec.elements ?? []) {
    const domId = `${safeClipId}-${el.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`
    cssRules.push(buildElementCss(domId, el, styleTokens))
    childHtmlParts.push(`  ${buildElementHtml(domId, el)}`)
    gsapLines.push(...buildElementGsap(domId, el, clipStartSec, clipDurSec))
  }

  if (spec.gsapTweens?.length) {
    for (const tween of spec.gsapTweens) {
      const rawTarget = tween.target.trim()
      const scopedTarget =
        rawTarget.startsWith("#") || rawTarget.startsWith(".")
          ? rawTarget
          : `#${safeClipId}-${rawTarget}`
      const absStart = Number((clipStartSec + tween.start).toFixed(3))
      const dur = Number((tween.duration ?? 0.6).toFixed(3))
      const toPayload: Record<string, string | number> = {
        ...tween.toVars,
        overwrite: "auto",
      }
      if (
        typeof toPayload.opacity === "number" &&
        toPayload.opacity > 0 &&
        toPayload.visibility === undefined
      ) {
        toPayload.visibility = "visible"
      }
      if (tween.method !== "set") {
        toPayload.duration = dur
        if (tween.ease) toPayload.ease = tween.ease
      }

      if (tween.method === "fromTo") {
        const fromPayload: Record<string, string | number> = {
          ...(tween.fromVars ?? {}),
        }
        if (
          typeof toPayload.opacity === "number" &&
          toPayload.opacity > 0 &&
          fromPayload.visibility === undefined
        ) {
          fromPayload.visibility = "visible"
        }
        gsapLines.push(
          `  tl.fromTo("${scopedTarget}", ${JSON.stringify(fromPayload)}, ${JSON.stringify(toPayload)}, ${absStart});`,
        )
      } else if (tween.method === "to") {
        gsapLines.push(
          `  tl.to("${scopedTarget}", ${JSON.stringify(toPayload)}, ${absStart});`,
        )
      } else {
        gsapLines.push(
          `  tl.set("${scopedTarget}", ${JSON.stringify(tween.toVars)}, ${absStart});`,
        )
      }

      if (tween.method !== "set" && tween.toVars.opacity === 0) {
        const endSec = Number((absStart + dur).toFixed(3))
        gsapLines.push(
          `  tl.set("${scopedTarget}", { opacity: 0 }, ${endSec});`,
        )
      }
    }
  }

  if (spec.customFragment) {
    const fragId = `${safeClipId}-custom`
    if (spec.customFragment.css?.trim()) {
      cssRules.push(spec.customFragment.css.trim())
    }
    childHtmlParts.push(
      `  <div id="${fragId}" style="position:absolute;inset:0;">\n    ${spec.customFragment.html}\n  </div>`,
    )
    if (spec.customFragment.timelineJs?.trim()) {
      gsapLines.push(
        `  (function() {`,
        `    var root = document.getElementById("${fragId}");`,
        `    var clipStart = ${clipStartSec};`,
        `    var duration = ${clipDurSec};`,
        `    var random = hfCreateSeededRandom(1337);`,
        `    ${spec.customFragment.timelineJs.trim()}`,
        `  })();`,
      )
    }
  }

  const html = `<section id="${safeClipId}" class="clip" data-start="${startAttr}" data-duration="${durAttr}" data-track-index="${laneIndex}">
${childHtmlParts.join("\n")}
</section>`

  return {
    html,
    css: cssRules.join("\n"),
    gsapLines,
  }
}
