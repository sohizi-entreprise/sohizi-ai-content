import sharp from "sharp"

function luminance([r, g, b]) {
  const [red, green, blue] = [r, g, b].map((value) => {
    const channel = value / 255
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function ratio(foreground, background) {
  const alpha = foreground[3] ?? 1
  const mixed = [0, 1, 2].map(
    (i) => foreground[i] * alpha + background[i] * (1 - alpha),
  )
  const a = luminance(mixed)
  const b = luminance(background)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** The middle ratio over a grid of pixels behind the text. */
async function ratioFromPixels(candidate, shot, scale) {
  const { x, y, w, h } = candidate.bbox
  const { data, info } = await sharp(shot)
    .extract({
      left: Math.floor(x * scale),
      top: Math.floor(y * scale),
      width: Math.max(1, Math.floor(w * scale)),
      height: Math.max(1, Math.floor(h * scale)),
    })
    .resize(16, 16, { fit: "fill", kernel: "nearest" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const ratios = []
  for (let i = 0; i < data.length; i += info.channels) {
    ratios.push(ratio(candidate.fg, [data[i], data[i + 1], data[i + 2]]))
  }
  ratios.sort((a, b) => a - b)
  return ratios[ratios.length >> 1]
}

export const needsPixels = (candidate) => !candidate.ownBg && !candidate.solidBg

/** Text below WCAG AA: 3:1 for large text, 4.5:1 otherwise. */
export async function findLowContrast(candidates, shot, scale) {
  const findings = []
  for (const candidate of candidates) {
    const backdrop = candidate.ownBg ?? candidate.solidBg
    const value = backdrop
      ? ratio(candidate.fg, backdrop)
      : await ratioFromPixels(candidate, shot, scale).catch(() => null)
    const required = candidate.large ? 3 : 4.5
    if (value !== null && value < required) {
      findings.push({
        selector: candidate.selector,
        text: candidate.text,
        ratio: Math.round(value * 10) / 10,
        required,
      })
    }
  }
  return findings
}
