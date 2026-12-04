import { describe, expect, it } from "vitest"
import { generateSlugSuffix, toSlug } from "../lib"
import { formatEstimateText } from "./account-preferences-dialog"
import { formatCredits, formatDate } from "./billing-summary"
import {
  ACCOUNT_PREFERENCES_TAB_ID,
  useEditorStore,
} from "@/features/editor/stores/editor-store"

describe("account-preferences-dialog helpers", () => {
  it("formats fixed and range model preference estimates", () => {
    expect(formatEstimateText(null)).toBeNull()
    expect(
      formatEstimateText({
        kind: "fixed",
        credits: 9,
        unitLabel: "credits",
      }),
    ).toBe("9 credits")
    expect(
      formatEstimateText({
        kind: "range",
        minCredits: 307,
        maxCredits: 1150,
        unitLabel: "credits (depending on duration)",
      }),
    ).toBe("307 - 1,150 credits (depending on duration)")
  })

  it("formats billing credits and dates", () => {
    expect(formatCredits("12500")).toBe("12,500")
    expect(formatDate(null)).toBe("—")
  })

  it("opens and re-focuses the account preferences editor tab without duplicating it", () => {
    useEditorStore.getState().closeAllTabs()
    useEditorStore.getState().openAccountPreferencesTab()

    expect(useEditorStore.getState().activeTabId).toBe(
      ACCOUNT_PREFERENCES_TAB_ID,
    )
    expect(useEditorStore.getState().openTabs).toHaveLength(1)
    expect(useEditorStore.getState().openTabs[0]?.name).toBe(
      "Preferences & Billing",
    )

    useEditorStore.getState().openAccountPreferencesTab()
    expect(useEditorStore.getState().openTabs).toHaveLength(1)
  })

  it("generates unique organization slugs with a random suffix for identical names", () => {
    const slugA = toSlug("My Studio")
    const slugB = toSlug("My Studio")

    expect(slugA).toMatch(/^my-studio-[0-9a-z]{8}$/)
    expect(slugB).toMatch(/^my-studio-[0-9a-z]{8}$/)
    expect(slugA).not.toBe(slugB)
  })

  it("normalizes punctuation and falls back to 'org' when name has no ASCII slug characters", () => {
    const suffix = generateSlugSuffix()
    expect(toSlug("  --My__Studio!!-- ", suffix)).toBe(`my-studio-${suffix}`)
    expect(toSlug("工作室", suffix)).toBe(`org-${suffix}`)
  })
})
