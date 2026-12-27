import type {
  HfCamera2DRig,
  HfClipSpec,
  HfCompositionVariable,
  HfMotionGraphicClipSpec,
  HfRegistryBlockClipSpec,
  HfShaderTransition,
  HfStyleTokens,
} from "@/hf-videos/libs/composition-spec"
import { HYPERFRAMES_RUNTIME_URL } from "@/hf-videos/libs/hyperframes-version"
import { compileCamera2DRig } from "./compile-camera"
import { compileCutTransitions, cutWrapperId } from "./compile-cut-transitions"
import {
  type CompilerClipInput,
  clipScreenSeconds,
  compileAudioClip,
  compileImageClip,
  compileVideoClip,
  escapeHtmlAttr,
  escapeSingleQuotedJson,
} from "./compile-media"
import {
  compileMotionGraphicClip,
  normalizePrimaryFontFamily,
} from "./compile-motion-graphic"
import { compileThreeSceneClip } from "./compile-three-scene"
import { compileTransitions } from "./compile-transitions"

export interface CompileCompositionInput {
  projectId: string
  title: string
  width: number
  height: number
  fps: number
  durationSeconds: number
  backgroundColor: string
  motionBlur: boolean
  styleTokens: HfStyleTokens
  cameraRig: HfCamera2DRig
  transitions: HfShaderTransition[]
  variables: HfCompositionVariable[]
  variableValues: Record<string, string | number | boolean>
  /** Fonts we host for this project; other families fall back to the bundled path. */
  fonts?: Array<{
    family: string
    files: Array<{ weight: number; style: "normal" | "italic"; url: string }>
  }>
  clips: Array<
    CompilerClipInput & {
      spec: HfClipSpec
    }
  >
}

const LIVE_VARIABLE_BRIDGE_JS = `
(function () {
  window.__hfConfig = window.__hfConfig || {};
  window.__hfApplyConfig = function (next) {
    if (!next || typeof next !== "object") return;
    window.__hfConfig = Object.assign({}, window.__hfConfig, next);
    var root = document.documentElement;
    Object.keys(next).forEach(function (key) {
      var val = next[key];
      if (val == null) return;
      root.style.setProperty("--hf-" + key, String(val));
      document.querySelectorAll('[data-hf-var="' + key + '"]').forEach(function (node) {
        // Rewriting identical text would destroy the per-word spans that animate in.
        var squash = function (text) { return String(text).replace(/\\s+/g, ""); };
        if (squash(node.textContent) !== squash(val)) node.textContent = String(val);
      });
    });
  };
})();
`.trim()

/** Variable values are typed by people, so quotes or brackets must not break the stylesheet. */
function cssVariableValue(
  type: HfCompositionVariable["type"] | undefined,
  value: string | number | boolean,
): string {
  const text = String(value).replace(/\s+/g, " ")
  if (type === "color") return text.replace(/[;{}<>"'\\]/g, "")
  if (!/[;{}<>()[\]"'\\]/.test(text)) return text
  return JSON.stringify(text).replace(/</g, "\\3c ")
}

/** Shows the current variable value on elements bound to a variable. */
function withVariableText(
  spec: HfMotionGraphicClipSpec,
  input: Pick<CompileCompositionInput, "variables" | "variableValues">,
): HfMotionGraphicClipSpec {
  return {
    ...spec,
    elements: (spec.elements ?? []).map((element) => {
      const id = element.variableId
      if (!id) return element
      const text =
        input.variableValues[id] ??
        element.text ??
        input.variables.find((variable) => variable.id === id)?.default
      return text === undefined ? element : { ...element, text: String(text) }
    }),
  }
}

/** Blocks read their values as `{{key}}` in the markup or `--hf-key` in CSS. */
function compileBlockValues(spec: HfRegistryBlockClipSpec): {
  html: string
  css: string
} {
  const values = spec.variableValues ?? {}
  return {
    html: (spec.htmlTemplate ?? "").replace(
      /\{\{\s*([\w-]+)\s*\}\}/g,
      (token, key: string) => {
        const value = values[key]
        return value === undefined ? token : escapeHtmlAttr(String(value))
      },
    ),
    css: Object.entries(values)
      .filter(([key]) => /^[\w-]+$/.test(key))
      .map(
        ([key, value]) =>
          ` --hf-${key}: ${cssVariableValue(/^(#|rgb|hsl)/.test(String(value)) ? "color" : undefined, value)};`,
      )
      .join(""),
  }
}

const SEEDED_PRNG_HELPER_JS = `
function hfCreateSeededRandom(seed) {
  var a = (seed >>> 0) || 1;
  return function () {
    var t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
`.trim()

const AMBIENT_GRAIN_SVG_DATA_URI = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`

/**
 * Assigns non-overlapping lane indices (`data-track-index`) with at most 3 non-media
 * clips per lane so HyperFrames linter rules `overlapping_clips_same_track` and
 * `timeline_track_too_dense` never trigger. Visual front-to-back stacking is
 * controlled independently via CSS `z-index`.
 */
function assignSafeLaneIndices(
  clips: Array<CompilerClipInput & { spec: HfClipSpec }>,
): Map<string, number> {
  const lanes: Array<{
    endTimes: number[]
    nonMediaCount: number
  }> = []
  const result = new Map<string, number>()

  const sorted = [...clips].sort((a, b) => a.startTime - b.startTime)
  for (const clip of sorted) {
    const start = clip.startTime
    const end = clip.startTime + clipScreenSeconds(clip)
    const isMedia = clip.type === "video" || clip.type === "audio"

    let chosenLane = -1
    for (let i = 0; i < lanes.length; i++) {
      const lane = lanes[i]
      if (!lane) continue
      if (!isMedia && lane.nonMediaCount >= 3) continue
      const lastEnd = lane.endTimes[lane.endTimes.length - 1] ?? -1
      if (lastEnd <= start) {
        chosenLane = i
        break
      }
    }

    if (chosenLane === -1) {
      chosenLane = lanes.length
      lanes.push({ endTimes: [], nonMediaCount: 0 })
    }

    const targetLane = lanes[chosenLane]!
    targetLane.endTimes.push(end)
    if (!isMedia) {
      targetLane.nonMediaCount += 1
    }
    result.set(clip.clipKey, chosenLane)
  }

  return result
}

function buildFontFaceRules(
  styleTokens: HfStyleTokens,
  extraFonts: string[],
  hostedFonts: NonNullable<CompileCompositionInput["fonts"]>,
): string {
  const rawList = [
    styleTokens.displayFont || "Space Grotesk",
    styleTokens.bodyFont || "Inter",
    styleTokens.monoFont || "JetBrains Mono",
    ...extraFonts,
  ]

  const expanded: string[] = []
  for (const item of rawList) {
    for (const part of item.split(",")) {
      const cleaned = part.replace(/['"]/g, "").trim()
      if (cleaned) {
        expanded.push(normalizePrimaryFontFamily(cleaned, ""))
      }
    }
  }

  const fonts = Array.from(new Set(expanded.filter(Boolean)))

  const hostedByFamily = new Map(
    hostedFonts.map((font) => [font.family.toLowerCase(), font]),
  )

  return fonts
    .flatMap((family) => {
      const hosted = hostedByFamily.get(family.toLowerCase())
      if (hosted) {
        // No local() source: an installed copy could differ from the rendered one.
        return hosted.files.map(
          (file) =>
            `@font-face { font-family: '${family}'; src: url('${encodeURI(file.url).replace(/'/g, "%27")}') format('woff2'); font-weight: ${file.weight}; font-style: ${file.style}; font-display: block; }`,
        )
      }
      const slug = family.replace(/\s+/g, "")
      return `@font-face { font-family: '${family}'; src: local('${family}'), url('capture/assets/fonts/${slug}.woff2') format('woff2'); font-display: swap; }`
    })
    .join("\n    ")
}

export function compileCompositionToHtml(
  input: CompileCompositionInput,
): string {
  const width = Math.max(16, Math.round(input.width || 1920))
  const height = Math.max(16, Math.round(input.height || 1080))
  const cutTransitions = compileCutTransitions(input.transitions, input.clips)
  const sortedClips = [...cutTransitions.clips].sort((a, b) => {
    if (a.zIndex !== b.zIndex) return a.zIndex - b.zIndex
    return a.startTime - b.startTime
  })

  const maxClipEnd =
    sortedClips.length > 0
      ? Math.max(...sortedClips.map((c) => c.startTime + c.durationSeconds))
      : 0
  const totalDuration = Number(
    Math.max(input.durationSeconds || 10, maxClipEnd, 1).toFixed(3),
  )

  const laneByClipKey = assignSafeLaneIndices(sortedClips)
  const hasThreeScene = sortedClips.some((c) => c.spec.kind === "three-scene")

  const displayFont = normalizePrimaryFontFamily(
    input.styleTokens.displayFont,
    "Space Grotesk",
  )
  const bodyFont = normalizePrimaryFontFamily(
    input.styleTokens.bodyFont,
    "Inter",
  )
  const monoFont = normalizePrimaryFontFamily(
    input.styleTokens.monoFont,
    "JetBrains Mono",
  )
  const normalizedStyleTokens: HfStyleTokens = {
    ...input.styleTokens,
    displayFont,
    bodyFont,
    monoFont,
  }

  const svgDefLines: string[] = []
  const htmlLines: string[] = []
  const cssLines: string[] = [
    `* { box-sizing: border-box; margin: 0; padding: 0; }`,
    `html, body { width: ${width}px; height: ${height}px; margin: 0; padding: 0; overflow: hidden; background: ${input.backgroundColor || normalizedStyleTokens.backgroundColor || "#09090f"}; font-family: '${bodyFont}', sans-serif; color: ${normalizedStyleTokens.textColor}; }`,
    `#root { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; isolation: isolate; background: ${input.backgroundColor || normalizedStyleTokens.backgroundColor || "#09090f"}; }`,
    `#stage-camera-rig { position: absolute; inset: 0; width: ${width}px; height: ${height}px; transform-origin: center center; will-change: transform; }`,
    `#stage-camera-shake { position: absolute; inset: 0; width: ${width}px; height: ${height}px; transform-origin: center center; will-change: transform; }`,
    `.clip { position: absolute; inset: 0; visibility: hidden; }`,
  ]

  // CSS variables from declared variables
  if (input.variables.length > 0) {
    const varRules = input.variables.map((v) => {
      const val = input.variableValues[v.id] ?? v.default
      return `  --hf-${v.id}: ${cssVariableValue(v.type, val)};`
    })
    cssLines.unshift(`:root {\n${varRules.join("\n")}\n}`)
  }

  // Ambient vignette & grain overlay
  if ((input.styleTokens.vignetteIntensity ?? 0) > 0) {
    const vig = input.styleTokens.vignetteIntensity
    cssLines.push(
      `#hf-ambient-vignette { position: absolute; inset: 0; z-index: 990; pointer-events: none; background: radial-gradient(circle at center, transparent 52%, rgba(0, 0, 0, ${vig.toFixed(2)}) 100%); }`,
    )
  }
  if ((input.styleTokens.grainOpacity ?? 0) > 0) {
    const grain = input.styleTokens.grainOpacity
    cssLines.push(
      `#hf-ambient-grain { position: absolute; inset: 0; z-index: 991; pointer-events: none; background-image: ${AMBIENT_GRAIN_SVG_DATA_URI}; opacity: ${grain.toFixed(3)}; mix-blend-mode: overlay; }`,
    )
  }

  const gsapLines: string[] = []
  const threeScriptLines: string[] = []

  // If project has zero clips, emit a clean starter title card clip so the player always renders a valid composition
  if (sortedClips.length === 0) {
    htmlLines.push(
      `        <section id="starter-card" class="clip" data-start="0" data-duration="${totalDuration}" data-track-index="0">`,
      `          <div id="starter-card-inner">`,
      `            <div id="starter-badge">HYPERFRAMES STUDIO</div>`,
      `            <h1 id="starter-title">${escapeHtmlAttr(input.title)}</h1>`,
      `            <p id="starter-sub">Prompt the AI agent on the left to generate scenes, 3D camera moves, and motion graphics.</p>`,
      `          </div>`,
      `        </section>`,
    )
    cssLines.push(
      `#starter-card { display: flex; align-items: center; justify-content: center; z-index: 10; background: radial-gradient(circle at 50% 35%, rgba(99, 102, 241, 0.22), transparent 65%); }`,
      `#starter-card-inner { text-align: center; max-width: ${Math.round(width * 0.72)}px; padding: 32px; }`,
      `#starter-badge { display: inline-block; font-family: '${monoFont}', monospace; font-size: 14px; letter-spacing: 0.18em; color: ${normalizedStyleTokens.secondaryColor}; border: 1px solid rgba(34, 211, 238, 0.35); background: rgba(34, 211, 238, 0.08); padding: 6px 16px; border-radius: 999px; margin-bottom: 20px; }`,
      `#starter-title { font-family: '${displayFont}', sans-serif; font-size: ${Math.round(width * 0.048)}px; font-weight: 700; color: ${normalizedStyleTokens.textColor}; letter-spacing: -0.02em; margin-bottom: 14px; }`,
      `#starter-sub { font-size: 20px; color: ${normalizedStyleTokens.mutedTextColor}; line-height: 1.5; }`,
    )
    gsapLines.push(
      `  tl.fromTo("#starter-badge", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, 0.1);`,
      `  tl.fromTo("#starter-title", { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.65, ease: "power3.out" }, 0.22);`,
      `  tl.fromTo("#starter-sub", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, 0.38);`,
    )
  } else {
    for (const clip of sortedClips) {
      const lane = laneByClipKey.get(clip.clipKey) ?? 0
      const spec = clip.spec
      const wrapped = cutTransitions.wrappedClipKeys.has(clip.clipKey)
      if (wrapped) {
        const wrapperId = cutWrapperId(clip.clipKey)
        const blendMode =
          (spec.kind === "video" || spec.kind === "image") && spec.blendMode
            ? ` mix-blend-mode: ${spec.blendMode};`
            : ""
        htmlLines.push(`        <div id="${wrapperId}">`)
        cssLines.push(
          `#${wrapperId} { position: absolute; inset: 0; z-index: ${clip.zIndex};${blendMode} }`,
        )
      }

      switch (spec.kind) {
        case "video": {
          const compiled = compileVideoClip(clip, spec, lane)
          htmlLines.push(`        ${compiled.html}`)
          cssLines.push(compiled.css)
          gsapLines.push(...compiled.gsapLines)
          svgDefLines.push(...compiled.svgDefs)
          break
        }
        case "audio": {
          const compiled = compileAudioClip(clip, spec, lane)
          htmlLines.push(`        ${compiled.html}`)
          gsapLines.push(...compiled.gsapLines)
          break
        }
        case "image": {
          const compiled = compileImageClip(clip, spec, lane)
          htmlLines.push(
            compiled.html
              .split("\n")
              .map((l) => `        ${l}`)
              .join("\n"),
          )
          cssLines.push(compiled.css)
          gsapLines.push(...compiled.gsapLines)
          svgDefLines.push(...compiled.svgDefs)
          break
        }
        case "motion-graphic": {
          const compiled = compileMotionGraphicClip(
            clip,
            withVariableText(spec, input),
            normalizedStyleTokens,
            lane,
          )
          htmlLines.push(
            compiled.html
              .split("\n")
              .map((l) => `        ${l}`)
              .join("\n"),
          )
          cssLines.push(compiled.css)
          gsapLines.push(...compiled.gsapLines)
          break
        }
        case "three-scene": {
          const compiled = compileThreeSceneClip(
            clip,
            spec,
            width,
            height,
            lane,
          )
          htmlLines.push(
            compiled.html
              .split("\n")
              .map((l) => `        ${l}`)
              .join("\n"),
          )
          cssLines.push(compiled.css)
          threeScriptLines.push(...compiled.scriptLines)
          break
        }
        case "registry-block": {
          const safeId = escapeHtmlAttr(clip.clipKey)
          const startAttr = escapeHtmlAttr(
            clip.startAnchor?.trim() ||
              String(Number(clip.startTime.toFixed(3))),
          )
          const durAttr = clipScreenSeconds(clip)
          const block = compileBlockValues(spec)
          htmlLines.push(
            `        <div id="${safeId}" class="clip" data-start="${startAttr}" data-duration="${durAttr}" data-track-index="${lane}">${block.html}</div>`,
          )
          cssLines.push(
            `#${safeId} { position: absolute; inset: 0; z-index: ${clip.zIndex};${block.css} }`,
          )
          break
        }
      }
      if (wrapped) htmlLines.push(`        </div>`)
    }
  }

  // Compile global 2D camera rig (sweep, dwell, shake, and multi-plane parallax)
  const cameraLines = compileCamera2DRig(
    input.cameraRig,
    width,
    height,
    sortedClips,
  )
  gsapLines.push(...cameraLines)

  gsapLines.push(...cutTransitions.gsapLines)

  // Transitions drawn over the picture rather than blending two clips
  const compiledTransitions = compileTransitions(
    cutTransitions.overlayTransitions,
    normalizedStyleTokens,
    width,
    height,
  )
  svgDefLines.push(...compiledTransitions.svgDefs)
  htmlLines.push(...compiledTransitions.htmlLines)
  cssLines.push(...compiledTransitions.cssLines)
  gsapLines.push(...compiledTransitions.gsapLines)

  // Ensure timeline spans the full composition duration
  gsapLines.push(`  tl.to({}, { duration: ${totalDuration} }, 0);`)

  const normalizedVariables = input.variables.map((v) => ({
    ...v,
    type: (v.type as string) === "text" ? "string" : v.type,
  }))

  const htmlVariablesAttr =
    normalizedVariables.length > 0
      ? ` data-composition-variables='${escapeSingleQuotedJson(normalizedVariables)}'`
      : ""

  const extraFonts: string[] = []
  for (const clip of sortedClips) {
    if (clip.spec.kind === "motion-graphic") {
      for (const el of clip.spec.elements) {
        if (el.style?.fontFamily) {
          extraFonts.push(el.style.fontFamily)
        }
      }
    }
  }
  const combinedSourceForFontScan = `${cssLines.join("\n")}\n${htmlLines.join("\n")}`
  for (const match of combinedSourceForFontScan.matchAll(
    /font-family\s*[:=]\s*["']?([^"';><}]+)/gi,
  )) {
    if (match[1]) {
      extraFonts.push(match[1])
    }
  }
  const fontFaceCss = buildFontFaceRules(
    normalizedStyleTokens,
    extraFonts,
    input.fonts ?? [],
  )

  const motionBlurAttr = input.motionBlur ? ` data-motion-blur="on"` : ""

  const threeScriptTag = hasThreeScene
    ? `\n  <script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script>`
    : ""

  const threeDispatcherLines =
    threeScriptLines.length > 0
      ? [
          `  var hfThreeRenderers = [];`,
          ...threeScriptLines,
          `  function hfDispatchThreeSeek(timeSec) {`,
          `    for (var i = 0; i < hfThreeRenderers.length; i++) {`,
          `      hfThreeRenderers[i](timeSec);`,
          `    }`,
          `  }`,
          `  tl.eventCallback("onUpdate", function() {`,
          `    hfDispatchThreeSeek(tl.time());`,
          `  });`,
          `  window.addEventListener("hf-seek", function(e) {`,
          `    var t = (e && e.detail && typeof e.detail.time === "number") ? e.detail.time : (window.__hfThreeTime || tl.time() || 0);`,
          `    hfDispatchThreeSeek(t);`,
          `  });`,
        ].join("\n")
      : ""

  const svgDefsHtml =
    svgDefLines.length > 0
      ? `\n    <svg id="hf-svg-defs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;" aria-hidden="true"><defs>${svgDefLines.join("")}</defs></svg>`
      : ""

  const vignetteHtml =
    (input.styleTokens.vignetteIntensity ?? 0) > 0
      ? `\n    <div id="hf-ambient-vignette"></div>`
      : ""

  const grainHtml =
    (input.styleTokens.grainOpacity ?? 0) > 0
      ? `\n    <div id="hf-ambient-grain"></div>`
      : ""

  return `<!DOCTYPE html>
<html lang="en"${htmlVariablesAttr}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=${width}, height=${height}" />
  <style data-hyperframes-text-rendering="true">html,body,*{text-rendering:geometricPrecision}</style>
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.12.7/dist/gsap.min.js"></script>${threeScriptTag}
  <script src="${HYPERFRAMES_RUNTIME_URL}"></script>
  <script>window.__hfConfig = ${JSON.stringify(input.variableValues).replace(/</g, "\\u003c")};</script>
  <script>${LIVE_VARIABLE_BRIDGE_JS}</script>
  <style>
    ${fontFaceCss}
    ${cssLines.join("\n    ")}
  </style>
</head>
<body>
  <div
    id="root"
    data-composition-id="main"
    data-start="0"
    data-duration="${totalDuration}"
    data-width="${width}"
    data-height="${height}"${motionBlurAttr}
  >${svgDefsHtml}
    <div id="stage-camera-rig">
      <div id="stage-camera-shake">
${htmlLines.join("\n")}
      </div>
    </div>${vignetteHtml}${grainHtml}
  </div>
  <script>
  ${SEEDED_PRNG_HELPER_JS}
  window.__hfApplyConfig(window.__hfConfig);
  window.__timelines = window.__timelines || {};
  const tl = gsap.timeline({ paused: true });
${gsapLines.join("\n")}
${threeDispatcherLines}
  window.__timelines["main"] = tl;
  </script>
</body>
</html>`
}
