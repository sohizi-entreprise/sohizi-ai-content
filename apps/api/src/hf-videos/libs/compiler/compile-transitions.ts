import type {
  HfShaderTransition,
  HfStyleTokens,
} from "@/hf-videos/libs/composition-spec"

export interface CompiledTransitionsOutput {
  svgDefs: string[]
  htmlLines: string[]
  cssLines: string[]
  gsapLines: string[]
}

export function compileTransitions(
  transitions: ReadonlyArray<HfShaderTransition> | undefined,
  styleTokens: HfStyleTokens,
  canvasWidth: number,
  canvasHeight: number,
): CompiledTransitionsOutput {
  const svgDefs: string[] = []
  const htmlLines: string[] = []
  const cssLines: string[] = []
  const gsapLines: string[] = []

  if (!transitions || transitions.length === 0) {
    return { svgDefs, htmlLines, cssLines, gsapLines }
  }

  transitions.forEach((tr, idx) => {
    const trId = `hf-transition-${idx}`
    const filterId = `hf-tr-filter-${idx}`
    const dur = Number(Math.max(0.15, tr.duration || 0.6).toFixed(3))
    const half = Number((dur / 2).toFixed(3))
    const start = Number(Math.max(0, tr.time - dur / 2).toFixed(3))
    const mid = Number((start + half).toFixed(3))
    const end = Number((start + dur).toFixed(3))
    const easeInOut = tr.ease || "power2.inOut"

    switch (tr.shader) {
      case "fade": {
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: -15%; z-index: 950; background: #000000; opacity: 0; visibility: hidden; pointer-events: none; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0 }, { opacity: 1, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
        )
        break
      }

      case "flash-through-white": {
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: 0; z-index: 950; background: radial-gradient(circle at 50% 50%, #ffffff 0%, rgba(255,255,255,0.92) 70%); opacity: 0; visibility: hidden; pointer-events: none; mix-blend-mode: screen; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, scale: 0.96 }, { opacity: 0.95, scale: 1.04, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, scale: 1, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
        )
        break
      }

      case "light-leak": {
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: -15%; z-index: 950; background: radial-gradient(circle at 30% 40%, rgba(251,146,60,0.92) 0%, rgba(244,63,94,0.65) 38%, rgba(168,85,247,0.28) 65%, transparent 82%); opacity: 0; visibility: hidden; pointer-events: none; mix-blend-mode: screen; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, xPercent: -22, scale: 1.1 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, xPercent: -22, scale: 1.1 }, { opacity: 0.92, xPercent: 4, scale: 1.18, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, xPercent: 24, scale: 1.04, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
        )
        break
      }

      case "whip-pan": {
        const whipPx = Math.round(canvasWidth * 0.22)
        svgDefs.push(
          `<filter id="${filterId}" x="-20%" y="-10%" width="140%" height="120%"><feGaussianBlur in="SourceGraphic" stdDeviation="32,0" /></filter>`,
        )
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: 0; z-index: 950; background: linear-gradient(90deg, transparent 0%, ${styleTokens.secondaryColor}44 35%, rgba(255,255,255,0.75) 50%, ${styleTokens.primaryColor}44 65%, transparent 100%); filter: url(#${filterId}); opacity: 0; visibility: hidden; pointer-events: none; mix-blend-mode: screen; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, x: ${-whipPx} }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, x: ${-whipPx} }, { opacity: 0.88, x: 0, duration: ${half}, ease: "power3.in", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, x: ${whipPx}, duration: ${half}, ease: "power3.out", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
          `  tl.to("#stage-camera-shake", { x: ${-Math.round(whipPx * 0.35)}, duration: ${half}, ease: "power3.in", overwrite: "auto" }, ${start});`,
          `  tl.fromTo("#stage-camera-shake", { x: ${Math.round(whipPx * 0.35)} }, { x: 0, duration: ${half}, ease: "power3.out", overwrite: "auto" }, ${mid});`,
          `  tl.set("#stage-camera-shake", { x: 0 }, ${end});`,
        )
        break
      }

      case "cinematic-zoom": {
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: 0; z-index: 950; background: radial-gradient(circle at 50% 50%, transparent 30%, ${styleTokens.primaryColor}55 75%, rgba(0,0,0,0.88) 100%); opacity: 0; visibility: hidden; pointer-events: none; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, scale: 1.2 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, scale: 1.2 }, { opacity: 0.85, scale: 1, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, scale: 0.9, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
          `  tl.to("#stage-camera-shake", { scale: 1.28, duration: ${half}, ease: "power3.in", overwrite: "auto" }, ${start});`,
          `  tl.to("#stage-camera-shake", { scale: 1, duration: ${half}, ease: "expo.out", overwrite: "auto" }, ${mid});`,
          `  tl.set("#stage-camera-shake", { scale: 1 }, ${end});`,
        )
        break
      }

      case "glitch": {
        htmlLines.push(
          `      <div id="${trId}">`,
          `        <div id="${trId}-slice-a"></div>`,
          `        <div id="${trId}-slice-b"></div>`,
          `      </div>`,
        )
        cssLines.push(
          `#${trId} { position: absolute; inset: 0; z-index: 950; opacity: 0; visibility: hidden; pointer-events: none; mix-blend-mode: hard-light; }`,
          `#${trId}-slice-a { position: absolute; inset: 0; background: repeating-linear-gradient(0deg, transparent 0px, transparent 14px, rgba(34,211,238,0.55) 14px, rgba(34,211,238,0.55) 22px, transparent 22px, transparent 48px); clip-path: inset(15% 0 45% 0); }`,
          `#${trId}-slice-b { position: absolute; inset: 0; background: repeating-linear-gradient(0deg, transparent 0px, transparent 24px, rgba(244,63,94,0.58) 24px, rgba(244,63,94,0.58) 34px, transparent 34px, transparent 64px); clip-path: inset(52% 0 12% 0); }`,
        )
        const q1 = Number((start + dur * 0.25).toFixed(3))
        const q3 = Number((start + dur * 0.75).toFixed(3))
        const qDur = Number((dur * 0.25).toFixed(3))
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0 }, { opacity: 0.92, duration: ${half}, ease: "steps(4)", overwrite: "auto" }, ${start});`,
          `  tl.fromTo("#${trId}-slice-a", { x: -42, skewX: 8 }, { x: 38, skewX: -6, duration: ${dur}, ease: "steps(6)", overwrite: "auto" }, ${start});`,
          `  tl.fromTo("#${trId}-slice-b", { x: 46, skewX: -10 }, { x: -34, skewX: 8, duration: ${dur}, ease: "steps(6)", overwrite: "auto" }, ${start});`,
          `  tl.to("#stage-camera-shake", { x: 24, y: -8, duration: ${qDur}, ease: "steps(2)", overwrite: "auto" }, ${q1});`,
          `  tl.to("#stage-camera-shake", { x: -20, y: 6, duration: ${qDur}, ease: "steps(2)", overwrite: "auto" }, ${mid});`,
          `  tl.to("#stage-camera-shake", { x: 0, y: 0, duration: ${qDur}, ease: "steps(2)", overwrite: "auto" }, ${q3});`,
          `  tl.to("#${trId}", { opacity: 0, duration: ${half}, ease: "steps(4)", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
          `  tl.set("#stage-camera-shake", { x: 0, y: 0 }, ${end});`,
        )
        break
      }

      case "chromatic-split": {
        svgDefs.push(
          `<filter id="${filterId}" x="-15%" y="-15%" width="130%" height="130%">` +
            `<feOffset in="SourceGraphic" dx="14" dy="-4" result="redShift" />` +
            `<feColorMatrix in="redShift" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.85 0" result="redChan" />` +
            `<feOffset in="SourceGraphic" dx="-14" dy="4" result="cyanShift" />` +
            `<feColorMatrix in="cyanShift" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.85 0" result="cyanChan" />` +
            `<feBlend mode="screen" in="redChan" in2="cyanChan" />` +
            `</filter>`,
        )
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: 0; z-index: 950; background: linear-gradient(135deg, rgba(244,63,94,0.65) 0%, transparent 48%, rgba(34,211,238,0.65) 100%); filter: url(#${filterId}); opacity: 0; visibility: hidden; pointer-events: none; mix-blend-mode: screen; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, scale: 1 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, scale: 1 }, { opacity: 0.9, scale: 1.06, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, scale: 1, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
        )
        break
      }

      case "sdf-iris": {
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: 0; z-index: 950; background: radial-gradient(circle at 50% 50%, ${styleTokens.backgroundColor} 0%, ${styleTokens.primaryColor} 68%, ${styleTokens.secondaryColor} 100%); clip-path: circle(0% at 50% 50%); opacity: 0; visibility: hidden; pointer-events: none; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0.96, clipPath: "circle(0% at 50% 50%)" }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0.96, clipPath: "circle(0% at 50% 50%)" }, { opacity: 0.96, clipPath: "circle(110% at 50% 50%)", duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, clipPath: "circle(150% at 50% 50%)", duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
        )
        break
      }

      case "ripple-waves": {
        svgDefs.push(
          `<filter id="${filterId}" x="-20%" y="-20%" width="140%" height="140%">` +
            `<feTurbulence type="turbulence" baseFrequency="0.025" numOctaves="2" seed="${idx + 11}" result="waveNoise" />` +
            `<feDisplacementMap in="SourceGraphic" in2="waveNoise" scale="48" xChannelSelector="R" yChannelSelector="G" />` +
            `</filter>`,
        )
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: 0; z-index: 950; background: repeating-radial-gradient(circle at 50% 50%, transparent 0px, transparent 28px, ${styleTokens.secondaryColor}55 32px, transparent 40px); filter: url(#${filterId}); opacity: 0; visibility: hidden; pointer-events: none; mix-blend-mode: screen; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, scale: 0.65 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, scale: 0.65 }, { opacity: 0.88, scale: 1.12, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, scale: 1.45, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
        )
        break
      }

      case "domain-warp": {
        svgDefs.push(
          `<filter id="${filterId}" x="-20%" y="-20%" width="140%" height="140%">` +
            `<feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="3" seed="${idx + 23}" result="warpNoise" />` +
            `<feDisplacementMap in="SourceGraphic" in2="warpNoise" scale="72" xChannelSelector="R" yChannelSelector="B" />` +
            `</filter>`,
        )
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: -10%; z-index: 950; background: conic-gradient(from 45deg at 50% 50%, ${styleTokens.primaryColor}88, ${styleTokens.secondaryColor}88, ${styleTokens.accentColor}88, ${styleTokens.primaryColor}88); filter: url(#${filterId}); opacity: 0; visibility: hidden; pointer-events: none; mix-blend-mode: screen; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, scale: 0.9, rotation: -12 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, scale: 0.9, rotation: -12 }, { opacity: 0.86, scale: 1.15, rotation: 6, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, scale: 1.28, rotation: 22, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
        )
        break
      }

      case "swirl-vortex": {
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: -20%; z-index: 950; background: conic-gradient(from 0deg at 50% 50%, transparent 0deg, ${styleTokens.primaryColor}aa 90deg, ${styleTokens.secondaryColor}cc 180deg, transparent 270deg, ${styleTokens.accentColor}99 360deg); border-radius: 50%; opacity: 0; visibility: hidden; pointer-events: none; mix-blend-mode: screen; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, rotation: 0, scale: 0.5 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, rotation: 0, scale: 0.5 }, { opacity: 0.9, rotation: 140, scale: 1.2, duration: ${half}, ease: "power2.in", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, rotation: 280, scale: 1.6, duration: ${half}, ease: "power2.out", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
          `  tl.to("#stage-camera-shake", { rotation: 8, scale: 1.12, duration: ${half}, ease: "power2.in", overwrite: "auto" }, ${start});`,
          `  tl.to("#stage-camera-shake", { rotation: 0, scale: 1, duration: ${half}, ease: "power2.out", overwrite: "auto" }, ${mid});`,
          `  tl.set("#stage-camera-shake", { rotation: 0, scale: 1 }, ${end});`,
        )
        break
      }

      case "gravitational-lens": {
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: 0; z-index: 950; background: radial-gradient(circle at 50% 50%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.92) 16%, ${styleTokens.secondaryColor}dd 22%, ${styleTokens.primaryColor}88 34%, transparent 62%); opacity: 0; visibility: hidden; pointer-events: none; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, scale: 0.35 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, scale: 0.35 }, { opacity: 0.94, scale: 1.25, duration: ${half}, ease: "expo.in", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, scale: 2.2, duration: ${half}, ease: "expo.out", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
          `  tl.to("#stage-camera-shake", { scale: 0.86, duration: ${half}, ease: "power2.in", overwrite: "auto" }, ${start});`,
          `  tl.to("#stage-camera-shake", { scale: 1, duration: ${half}, ease: "expo.out", overwrite: "auto" }, ${mid});`,
          `  tl.set("#stage-camera-shake", { scale: 1 }, ${end});`,
        )
        break
      }

      case "thermal-distortion": {
        svgDefs.push(
          `<filter id="${filterId}" x="-15%" y="-15%" width="130%" height="130%">` +
            `<feTurbulence type="fractalNoise" baseFrequency="0.01 0.04" numOctaves="2" seed="${idx + 41}" result="heatNoise" />` +
            `<feDisplacementMap in="SourceGraphic" in2="heatNoise" scale="36" xChannelSelector="R" yChannelSelector="G" />` +
            `</filter>`,
        )
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: 0; z-index: 950; background: linear-gradient(180deg, rgba(250,204,21,0.75) 0%, rgba(249,115,22,0.82) 38%, rgba(239,68,68,0.78) 68%, rgba(88,28,135,0.75) 100%); filter: url(#${filterId}); opacity: 0; visibility: hidden; pointer-events: none; mix-blend-mode: color-dodge; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, y: ${Math.round(canvasHeight * 0.08)} }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, y: ${Math.round(canvasHeight * 0.08)} }, { opacity: 0.9, y: 0, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, y: ${-Math.round(canvasHeight * 0.08)}, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
        )
        break
      }

      case "ridged-burn": {
        svgDefs.push(
          `<filter id="${filterId}" x="-15%" y="-15%" width="130%" height="130%">` +
            `<feTurbulence type="turbulence" baseFrequency="0.035" numOctaves="3" seed="${idx + 59}" result="burnNoise" />` +
            `<feDisplacementMap in="SourceGraphic" in2="burnNoise" scale="54" xChannelSelector="R" yChannelSelector="G" />` +
            `</filter>`,
        )
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: -10%; z-index: 950; background: radial-gradient(circle at 50% 50%, transparent 28%, rgba(251,146,60,0.95) 44%, rgba(220,38,38,0.9) 52%, rgba(9,9,15,0.96) 66%); filter: url(#${filterId}); opacity: 0; visibility: hidden; pointer-events: none; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, scale: 0.45 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, scale: 0.45 }, { opacity: 0.94, scale: 1.15, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, scale: 2.1, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
        )
        break
      }

      case "cross-warp-morph": {
        svgDefs.push(
          `<filter id="${filterId}" x="-20%" y="-20%" width="140%" height="140%">` +
            `<feGaussianBlur in="SourceGraphic" stdDeviation="18" result="morphBlur" />` +
            `</filter>`,
        )
        htmlLines.push(`      <div id="${trId}"></div>`)
        cssLines.push(
          `#${trId} { position: absolute; inset: -10%; z-index: 950; background: linear-gradient(120deg, ${styleTokens.primaryColor}88 0%, ${styleTokens.secondaryColor}88 50%, ${styleTokens.accentColor}88 100%); filter: url(#${filterId}); opacity: 0; visibility: hidden; pointer-events: none; mix-blend-mode: screen; }`,
        )
        gsapLines.push(
          `  tl.set("#${trId}", { visibility: "visible", opacity: 0, scaleX: 0.85, scaleY: 1.15 }, ${start});`,
          `  tl.fromTo("#${trId}", { opacity: 0, scaleX: 0.85, scaleY: 1.15 }, { opacity: 0.85, scaleX: 1.15, scaleY: 0.88, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${start});`,
          `  tl.to("#${trId}", { opacity: 0, scaleX: 1, scaleY: 1, duration: ${half}, ease: "${easeInOut}", overwrite: "auto" }, ${mid});`,
          `  tl.set("#${trId}", { opacity: 0, visibility: "hidden" }, ${end});`,
        )
        break
      }
    }
  })

  return { svgDefs, htmlLines, cssLines, gsapLines }
}
