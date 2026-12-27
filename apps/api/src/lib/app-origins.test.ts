import { afterEach, describe, expect, it } from "bun:test"
import { appOrigins, appUrl, authBaseUrl } from "./app-origins"

const saved = { ...process.env }
const setEnv = (web: string, shorts?: string) => {
  process.env.FRONTEND_URL = web
  process.env.BETTER_AUTH_URL = web
  if (shorts) process.env.SHORTS_WEB_URL = shorts
  else delete process.env.SHORTS_WEB_URL
}

describe("app origins", () => {
  afterEach(() => {
    for (const key of ["FRONTEND_URL", "BETTER_AUTH_URL", "SHORTS_WEB_URL"]) {
      if (saved[key] === undefined) delete process.env[key]
      else process.env[key] = saved[key]
    }
  })

  it("uses the local shorts address only on this machine", () => {
    setEnv("http://localhost:3000")
    expect(appUrl("shorts")).toBe("http://localhost:3002")
    setEnv("https://app.example.com")
    expect(appUrl("shorts")).toBeUndefined()
    expect(appOrigins()).toEqual(["https://app.example.com"])
  })

  it("keeps the fixed address until shorts has one", () => {
    setEnv("https://app.example.com")
    expect(authBaseUrl()).toBe("https://app.example.com")
    setEnv("https://app.example.com", "https://shorts.example.com")
    expect(authBaseUrl()).toEqual({
      allowedHosts: ["shorts.example.com"],
      protocol: "https",
      fallback: "https://app.example.com",
    })
  })
})
