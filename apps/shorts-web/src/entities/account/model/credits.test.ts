import { describe, expect, it } from "bun:test"
import { getCreditsView } from "./credits"
import type { BillingSummary } from "@sohizi/account"

const plan = (allowance: string) =>
  ({ allowance }) as NonNullable<BillingSummary["plan"]>

describe("getCreditsView", () => {
  it("shows what is left of the plan", () => {
    expect(getCreditsView({ balance: "1500", plan: plan("3000") })).toEqual({
      amount: "1,500",
      allowance: "3,000",
      progress: 50,
    })
  })

  it("hides the allowance when extra credits exceed it", () => {
    expect(getCreditsView({ balance: "4000", plan: plan("3000") })).toEqual({
      amount: "4,000",
      allowance: null,
      progress: 100,
    })
  })

  it("is empty without credits or a plan", () => {
    expect(getCreditsView({ balance: "0", plan: null }).progress).toBe(0)
  })
})
