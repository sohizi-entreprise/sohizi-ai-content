import { describe, expect, it } from "bun:test"
import { hfStyleTokensSchema } from "@/hf-videos/libs/composition-spec"
import { compileCompositionToHtml } from "./compile-composition"
import { validateCompiledHyperframeHtml } from "./validate-html"

type Fonts = Parameters<typeof compileCompositionToHtml>[0]["fonts"]

function compile(fonts?: Fonts) {
  return compileCompositionToHtml({
    projectId: "p",
    title: "Fonts",
    width: 1080,
    height: 1920,
    fps: 30,
    durationSeconds: 8,
    backgroundColor: "#09090f",
    motionBlur: false,
    styleTokens: hfStyleTokensSchema.parse({}),
    cameraRig: { enabled: true, waypoints: [] },
    transitions: [],
    variables: [],
    variableValues: {},
    fonts,
    clips: [],
  })
}

const fontFaces = (html: string) => html.match(/@font-face \{[^}]*\}/g) ?? []

describe("project fonts", () => {
  const [firstFace = ""] = fontFaces(compile())
  const family = /font-family: '([^']+)'/.exec(firstFace)?.[1] ?? ""
  const files = [
    { weight: 400, style: "normal" as const, url: "https://cdn/a-400.woff2" },
    { weight: 700, style: "italic" as const, url: "https://cdn/a-700i.woff2" },
  ]

  it("loads every weight and style from our storage", () => {
    const html = compile([{ family: family.toUpperCase(), files }])
    const faces = fontFaces(html).filter((face) => face.includes(`'${family}'`))
    expect(faces).toHaveLength(2)
    expect(faces[0]).toContain("https://cdn/a-400.woff2")
    expect(faces[1]).toContain("font-weight: 700; font-style: italic")
    expect(faces.join()).not.toContain("local(")
    expect(html).toContain(`font-family: '${family}'`)
    expect(validateCompiledHyperframeHtml(html)).toEqual(
      validateCompiledHyperframeHtml(compile()),
    )
  })

  it("leaves other fonts alone and skips fonts the video doesn't use", () => {
    expect(compile([{ family: "Unused Font", files }])).toBe(compile())
  })
})
