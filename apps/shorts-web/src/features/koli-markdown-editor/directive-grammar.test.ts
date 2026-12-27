import { describe, expect, test } from "bun:test"
import {
  findInlineDirective,
  formatRange,
  formatTime,
  humanizeEnum,
  matchContainer,
  parseAttributes,
  parseBlockDirectiveLine,
  parseKeyValue,
  parseListRows,
  parseListValue,
  parsePropertyItems,
  parseSourceItems,
  parseTimelineItems,
  parseTypeDuration,
  serializeAttributes,
  serializeBlockDirectiveLine,
  serializeKeyValue,
  serializePropertyItems,
  serializeSourceItems,
  serializeTimelineItems,
} from "@sohizi/ui-v2"

describe("attributes", () => {
  test("parses quoted, single-quoted and escaped values in order", () => {
    const attrs = parseAttributes(
      `id="s01_l2" text='He said "go"' note="line one\\nline two" span="2"`,
    )
    expect(attrs).toEqual({
      id: "s01_l2",
      text: 'He said "go"',
      note: "line one\nline two",
      span: "2",
    })
    expect(Object.keys(attrs ?? {})).toEqual(["id", "text", "note", "span"])
  })

  test("serializes back with quoting rules", () => {
    expect(
      serializeAttributes({ text: 'He said "go"', note: "a\nb", span: "2" }),
    ).toBe(`{text='He said "go"' note="a\\nb" span="2"}`)
    expect(serializeAttributes({})).toBe("")
  })

  test("rejects unterminated values", () => {
    expect(parseAttributes(`id="open`)).toBeNull()
  })
})

describe("block directive lines", () => {
  test("parses leaf and container heads", () => {
    expect(
      parseBlockDirectiveLine(
        `::image[A red [bike]]{src="https://x.test/a.jpg"}`,
      ),
    ).toEqual({
      colons: 2,
      name: "image",
      label: "A red [bike]",
      attributes: { src: "https://x.test/a.jpg" },
    })
    expect(parseBlockDirectiveLine('::::grid{cols="3"}')?.colons).toBe(4)
    expect(parseBlockDirectiveLine(":::col")?.label).toBeNull()
  })

  test("rejects trailing text and spaced syntax", () => {
    expect(parseBlockDirectiveLine('::image[a] {src="x"}')).toBeNull()
    expect(parseBlockDirectiveLine('::image[a]{src="x"} extra')).toBeNull()
  })

  test("round-trips a head", () => {
    const line = `:::shot[Mainframe room]{id="s01" trans_in="fade_black 0.4"}`
    const parsed = parseBlockDirectiveLine(line)
    expect(parsed && serializeBlockDirectiveLine(parsed)).toBe(line)
  })
})

describe("containers", () => {
  test("keeps nested cols inside a four-colon grid", () => {
    const source = [
      `::::grid{cols="3"}`,
      ":::col",
      `::image[Wet]{src="a"}`,
      ":::",
      `:::col{span="2"}`,
      "Text goes here.",
      ":::",
      "::::",
      "",
      "After",
    ].join("\n")
    const match = matchContainer(source)
    expect(match?.name).toBe("grid")
    expect(match?.raw.endsWith("::::")).toBe(true)
    expect(match?.body.split("\n")).toHaveLength(6)
  })

  test("ignores fences inside code blocks and returns null when unclosed", () => {
    const source = [":::callout", "```", ":::", "```", ":::"].join("\n")
    expect(matchContainer(source)?.body).toBe("```\n:::\n```")
    expect(matchContainer(":::callout\nstill streaming")).toBeNull()
  })

  test("filters by name", () => {
    expect(matchContainer(":::callout\nx\n:::", ["shot"])).toBeNull()
  })
})

describe("inline directives", () => {
  test("finds refs, badges and times inside text", () => {
    const match = findInlineDirective(
      `Hello :ref[Jobs]{slug="char-steve-jobs"}: ship it`,
      ["ref"],
    )
    expect(match?.label).toBe("Jobs")
    expect(match?.attributes.slug).toBe("char-steve-jobs")
    expect(match?.raw).toBe(`:ref[Jobs]{slug="char-steve-jobs"}`)
    expect(findInlineDirective("At :time[28] the fire", ["time"])?.label).toBe(
      "28",
    )
  })

  test("ignores URLs and bare words", () => {
    expect(
      findInlineDirective("https://example.com:badge", ["badge"]),
    ).toBeNull()
    expect(findInlineDirective("Note:badge is plain", ["badge"])).toBeNull()
  })
})

describe("mini-syntaxes", () => {
  test("lists, key-values and type-durations", () => {
    expect(parseListValue("ent_jobs, ent_garage")).toEqual([
      "ent_jobs",
      "ent_garage",
    ])
    const entries = parseKeyValue(
      "from_val: 0; to_val: 25000; units: 50 APPLE I BOARDS",
    )
    expect(entries).toEqual([
      ["from_val", "0"],
      ["to_val", "25000"],
      ["units", "50 APPLE I BOARDS"],
    ])
    expect(serializeKeyValue(entries)).toBe(
      "from_val: 0; to_val: 25000; units: 50 APPLE I BOARDS",
    )
    expect(parseTypeDuration("dissolve 0.35")).toEqual({
      type: "dissolve",
      seconds: 0.35,
    })
    expect(parseTypeDuration("match_cut")).toEqual({
      type: "match_cut",
      seconds: null,
    })
  })

  test("times and enums", () => {
    expect(formatTime("28")).toBe("0:28")
    expect(formatTime(75.9)).toBe("1:15")
    expect(formatRange("0", "3.2")).toBe("0:00 – 0:03")
    expect(humanizeEnum("medium_wide")).toBe("Medium wide")
  })
})

describe("list bodies", () => {
  test("rows keep optional trailing fields optional", () => {
    expect(
      parseListRows("- 0 | Strong entrance | b_hook\n- 8 | Signal"),
    ).toEqual([
      ["0", "Strong entrance", "b_hook"],
      ["8", "Signal"],
    ])
  })

  test("sources round-trip", () => {
    const body = [
      "- [Neo-Noir Lighting](https://example.com/noir) | Film lighting techniques",
      "- [Bare](https://example.com/bare)",
    ].join("\n")
    expect(serializeSourceItems(parseSourceItems(body))).toBe(body)
  })

  test("properties split at the first colon-space", () => {
    const items = parsePropertyItems("- Aspect ratio: 16:9\n- Note: a: b")
    expect(items).toEqual([
      { label: "Aspect ratio", value: "16:9" },
      { label: "Note", value: "a: b" },
    ])
    expect(serializePropertyItems(items)).toBe(
      "- Aspect ratio: 16:9\n- Note: a: b",
    )
  })

  test("timeline round-trip", () => {
    const body = "- 0 | Strong entrance | b_hook\n- 8 | The mysterious signal"
    expect(serializeTimelineItems(parseTimelineItems(body))).toBe(body)
  })
})
