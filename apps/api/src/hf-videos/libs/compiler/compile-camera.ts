import type { HfCamera2DRig } from "@/hf-videos/libs/composition-spec"
import type { CompilerClipInput } from "./compile-media"

function computeCameraOffset(
  focusX: number,
  focusY: number,
  scale: number,
  canvasWidth: number,
  canvasHeight: number,
): { x: number; y: number } {
  const centerX = canvasWidth / 2
  const centerY = canvasHeight / 2
  return {
    x: Number((centerX - focusX * scale).toFixed(2)),
    y: Number((centerY - focusY * scale).toFixed(2)),
  }
}

export function compileCamera2DRig(
  rig: HfCamera2DRig | undefined,
  canvasWidth: number,
  canvasHeight: number,
  clips: ReadonlyArray<CompilerClipInput> = [],
): string[] {
  if (!rig || !rig.enabled || !rig.waypoints || rig.waypoints.length === 0) {
    return []
  }

  const sorted = [...rig.waypoints].sort((a, b) => a.time - b.time)
  const lines: string[] = ["  // 2D Stage Camera Rig (Dwell-and-Sweep)"]

  let cursorTime = 0
  for (let i = 0; i < sorted.length; i++) {
    const wp = sorted[i]
    if (!wp) continue
    const scale = wp.scale ?? 1
    const rotation = wp.rotation ?? 0
    const { x, y } = computeCameraOffset(
      wp.focusX,
      wp.focusY,
      scale,
      canvasWidth,
      canvasHeight,
    )

    let arrivalTime = wp.time

    if (i === 0) {
      lines.push(
        `  tl.set("#stage-camera-rig", { x: ${x}, y: ${y}, scale: ${scale}, rotation: ${rotation} }, ${Number(wp.time.toFixed(3))});`,
      )
      arrivalTime = wp.time
      cursorTime = wp.time + (wp.dwellSeconds ?? 0)
    } else {
      const prev = sorted[i - 1]
      const sweepStart = Math.max(
        cursorTime,
        (prev?.time ?? 0) + (prev?.dwellSeconds ?? 0),
      )
      const sweepEnd = Math.max(sweepStart, wp.time)
      const duration = Number((sweepEnd - sweepStart).toFixed(3))

      if (duration > 0.02) {
        lines.push(
          `  tl.to("#stage-camera-rig", { x: ${x}, y: ${y}, scale: ${scale}, rotation: ${rotation}, duration: ${duration}, ease: "${wp.ease ?? "power3.inOut"}", overwrite: "auto" }, ${Number(sweepStart.toFixed(3))});`,
        )
      } else {
        lines.push(
          `  tl.set("#stage-camera-rig", { x: ${x}, y: ${y}, scale: ${scale}, rotation: ${rotation} }, ${Number(sweepEnd.toFixed(3))});`,
        )
      }

      arrivalTime = sweepEnd
      cursorTime = sweepEnd + (wp.dwellSeconds ?? 0)
    }

    // Compile deterministic camera shake on #stage-camera-shake if configured on waypoint
    if (wp.shake && wp.shake.intensity > 0) {
      const intensity = Math.min(50, Math.max(0.5, wp.shake.intensity))
      const frequency = Math.min(30, Math.max(1, wp.shake.frequency ?? 10))
      const shakeWindow = Math.max(
        0.25,
        Math.min(
          wp.dwellSeconds && wp.dwellSeconds > 0 ? wp.dwellSeconds : 0.6,
          2.5,
        ),
      )
      const stepDur = Number(Math.max(0.03, 1 / (frequency * 2)).toFixed(3))
      const totalSteps = Math.max(
        2,
        Math.min(36, Math.floor(shakeWindow / stepDur)),
      )

      for (let s = 0; s < totalSteps; s++) {
        const decay = 1 - s / totalSteps
        const dirX = s % 2 === 0 ? 1 : -1
        const dirY = s % 3 === 0 ? -1 : 1
        const angle = (s + 1) * 1.9
        const sx = Number(
          (Math.cos(angle) * intensity * decay * dirX).toFixed(2),
        )
        const sy = Number(
          (Math.sin(angle) * intensity * 0.75 * decay * dirY).toFixed(2),
        )
        const sRot = Number(
          (intensity * 0.06 * decay * (s % 2 === 0 ? 1 : -1)).toFixed(3),
        )
        const stepStart = Number((arrivalTime + s * stepDur).toFixed(3))
        lines.push(
          `  tl.to("#stage-camera-shake", { x: ${sx}, y: ${sy}, rotation: ${sRot}, duration: ${stepDur}, ease: "sine.inOut", overwrite: "auto" }, ${stepStart});`,
        )
      }
      const shakeEnd = Number((arrivalTime + totalSteps * stepDur).toFixed(3))
      lines.push(
        `  tl.set("#stage-camera-shake", { x: 0, y: 0, rotation: 0 }, ${shakeEnd});`,
      )
    }
  }

  // Compile multi-plane parallax offsets for clips with non-zero parallaxDepth * trackParallaxFactor
  const parallaxClips = clips.filter((c) => {
    if (c.type === "audio") return false
    const eff = (c.parallaxDepth ?? 0) * (c.trackParallaxFactor ?? 1)
    return Math.abs(eff) > 0.01 && sorted.length > 1
  })

  if (parallaxClips.length > 0) {
    lines.push("  // Multi-Plane Depth Parallax")
    const centerX = canvasWidth / 2
    const centerY = canvasHeight / 2

    for (const clip of parallaxClips) {
      const eff = (clip.parallaxDepth ?? 0) * (clip.trackParallaxFactor ?? 1)
      let pCursor = 0
      for (let i = 0; i < sorted.length; i++) {
        const wp = sorted[i]
        if (!wp) continue
        const dx = Number(((centerX - wp.focusX) * eff * 0.35).toFixed(2))
        const dy = Number(((centerY - wp.focusY) * eff * 0.35).toFixed(2))

        if (i === 0) {
          lines.push(
            `  tl.set("#${clip.clipKey}", { x: ${dx}, y: ${dy} }, ${Number(wp.time.toFixed(3))});`,
          )
          pCursor = wp.time + (wp.dwellSeconds ?? 0)
          continue
        }

        const prev = sorted[i - 1]
        const sweepStart = Math.max(
          pCursor,
          (prev?.time ?? 0) + (prev?.dwellSeconds ?? 0),
        )
        const sweepEnd = Math.max(sweepStart, wp.time)
        const duration = Number((sweepEnd - sweepStart).toFixed(3))

        if (duration > 0.02) {
          lines.push(
            `  tl.to("#${clip.clipKey}", { x: ${dx}, y: ${dy}, duration: ${duration}, ease: "${wp.ease ?? "power3.inOut"}", overwrite: "auto" }, ${Number(sweepStart.toFixed(3))});`,
          )
        } else {
          lines.push(
            `  tl.set("#${clip.clipKey}", { x: ${dx}, y: ${dy} }, ${Number(sweepEnd.toFixed(3))});`,
          )
        }
        pCursor = sweepEnd + (wp.dwellSeconds ?? 0)
      }
    }
  }

  return lines
}
