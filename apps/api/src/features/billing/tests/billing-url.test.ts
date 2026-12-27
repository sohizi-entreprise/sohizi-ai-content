import { afterEach, describe, expect, it } from "bun:test"
import { billingUrl } from "../stripe"

const original = {
  FRONTEND_URL: process.env.FRONTEND_URL,
  SHORTS_WEB_URL: process.env.SHORTS_WEB_URL,
}

afterEach(() => {
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe("billingUrl", () => {
  it("returns each app to its own billing page", () => {
    process.env.FRONTEND_URL = "https://app.test"
    process.env.SHORTS_WEB_URL = "https://shorts.test"
    expect(billingUrl("web")).toBe("https://app.test/account/billing")
    expect(billingUrl("shorts")).toBe("https://shorts.test/settings/billing")
  })

  it("refuses an app without a configured address", () => {
    process.env.FRONTEND_URL = "https://app.test"
    delete process.env.SHORTS_WEB_URL
    expect(() => billingUrl("shorts")).toThrow("not configured")
  })
})
