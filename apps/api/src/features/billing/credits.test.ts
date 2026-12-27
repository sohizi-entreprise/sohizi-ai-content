import { describe, expect, test } from "bun:test"
import {
  creditsToMicrocredits,
  microcreditsToCredits,
  usdToMicrocredits,
} from "./credits"
import { ESTIMATE_OVERBOOKING_FACTOR, TOKEN_OVERHEAD_RATE } from "./constants"
import { InsufficientCreditsError } from "./errors"

const tokens = { overheadRate: TOKEN_OVERHEAD_RATE }

describe("usdToMicrocredits", () => {
  test("charges a small call for what it cost, not a whole credit", () => {
    // $0.001323 + 8% = $0.00142884, at $0.01 a credit
    expect(Number(usdToMicrocredits(0.001323, tokens))).toBe(142_884)
  })

  test("does not add up rounding across the steps of a run", () => {
    let total = 0n
    for (let step = 0; step < 60; step++)
      total += usdToMicrocredits(0.001323, tokens)
    expect(microcreditsToCredits(total)).toBe(8.57304)
  })

  test("rounds a part of a microcredit up", () => {
    expect(Number(usdToMicrocredits(0.000000001))).toBe(1)
    expect(Number(usdToMicrocredits(0.000000015))).toBe(2)
  })

  test("never rounds float noise up", () => {
    for (let cents = 1; cents <= 2000; cents++) {
      expect(Number(usdToMicrocredits(cents / 100, tokens))).toBe(
        cents * 1_080_000,
      )
    }
  })

  test("rounds a hold once, after the overbooking", () => {
    expect(
      Number(
        usdToMicrocredits(0.001323, {
          ...tokens,
          holdFactor: ESTIMATE_OVERBOOKING_FACTOR,
        }),
      ),
    ).toBe(164_317)
  })

  test("charges nothing for a free call and rejects an invalid cost", () => {
    expect(Number(usdToMicrocredits(0, tokens))).toBe(0)
    expect(() => usdToMicrocredits(-1)).toThrow("Invalid provider cost")
    expect(() => usdToMicrocredits(Number.NaN)).toThrow("Invalid provider cost")
  })
})

describe("whole credits", () => {
  test("convert both ways", () => {
    expect(Number(creditsToMicrocredits(700))).toBe(700_000_000)
    expect(microcreditsToCredits(699_857_116n)).toBe(699.857116)
    expect(() => creditsToMicrocredits(1.5)).toThrow("whole number")
  })

  test("are what an insufficient balance error reports", () => {
    expect(new InsufficientCreditsError("org", 2_500_000n, 0n).message).toBe(
      "Insufficient credits for organization org: requested 2.5, available 0",
    )
  })
})
