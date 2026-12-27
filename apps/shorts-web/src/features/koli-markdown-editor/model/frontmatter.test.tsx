import { describe, expect, test } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import {
  KoliBlueprintHeader,
  KoliGenericFrontmatter,
  koliFrontmatterVariant,
} from "@sohizi/ui-v2"
import { readFrontmatter } from "./frontmatter"

describe("frontmatter variant", () => {
  test("uses the brief header when front_type is missing or brief", () => {
    expect(koliFrontmatterVariant({})).toBe("brief")
    expect(koliFrontmatterVariant({ title: "Brief" })).toBe("brief")
    expect(koliFrontmatterVariant({ front_type: "brief" })).toBe("brief")
  })

  test("uses the generic card when front_type is generic", () => {
    expect(koliFrontmatterVariant({ front_type: "generic" })).toBe("generic")
  })

  test("renders generic keys and hides front_type", () => {
    const data = readFrontmatter(`front_type: generic
type: script
title: How Apple Started in a Garage
language: en
duration: 30`)
    const html = renderToStaticMarkup(
      koliFrontmatterVariant(data) === "generic" ? (
        <KoliGenericFrontmatter data={data} />
      ) : (
        <KoliBlueprintHeader data={data} />
      ),
    )
    expect(html).toContain("How Apple Started in a Garage")
    expect(html).toContain("Language")
    expect(html).toContain("en")
    expect(html).toContain("Duration")
    expect(html).toContain("30")
    expect(html).not.toContain("front_type")
    expect(html).not.toContain("Frame rate")
  })
})
