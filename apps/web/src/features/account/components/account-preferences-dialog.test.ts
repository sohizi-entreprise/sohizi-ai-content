import { describe, expect, it } from "vitest"
import { formatCreditCost, formatCredits, formatDate } from "@sohizi/account"
import { generateSlugSuffix, toSlug } from "../lib"
import { formatEstimateText } from "./account-preferences-dialog"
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
        credits: 2.64,
        unitLabel: "credits",
      }),
    ).toBe("2.6 credits")
    expect(
      formatEstimateText({
        kind: "range",
        minCredits: 92,
        maxCredits: 1345,
        unitLabel: "credits (depending on duration)",
      }),
    ).toBe("92 - 1,345 credits (depending on duration)")
  })

  it("formats billing credits and dates", () => {
    expect(formatCredits("12500")).toBe("12,500")
    expect(formatCredits("659.52")).toBe("659")
    expect(formatCreditCost(0.02)).toBe("<0.1")
    expect(formatCreditCost(0)).toBe("0")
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
