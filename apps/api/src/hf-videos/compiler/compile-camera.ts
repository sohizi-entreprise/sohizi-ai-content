import type { HfCamera2DRig } from "../schemas/composition-spec"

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

    if (i === 0) {
      lines.push(
        `  tl.set("#stage-camera-rig", { x: ${x}, y: ${y}, scale: ${scale}, rotation: ${rotation} }, ${Number(wp.time.toFixed(3))});`,
      )
      cursorTime = wp.time + (wp.dwellSeconds ?? 0)
      continue
    }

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

    cursorTime = sweepEnd + (wp.dwellSeconds ?? 0)
  }

  return lines
}
