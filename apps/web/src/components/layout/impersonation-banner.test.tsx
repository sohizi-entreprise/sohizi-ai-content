// @vitest-environment jsdom
import { createElement } from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ImpersonationBanner } from "./impersonation-banner"

const authMocks = vi.hoisted(() => ({
  useSession: vi.fn(),
  exitImpersonationOrSignOut: vi.fn(),
}))

vi.mock("@/lib/auth-client", () => ({
  useSession: authMocks.useSession,
  exitImpersonationOrSignOut: authMocks.exitImpersonationOrSignOut,
}))

describe("ImpersonationBanner", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authMocks.exitImpersonationOrSignOut.mockResolvedValue(undefined)
  })

  afterEach(() => {
    cleanup()
  })

  it("renders nothing when the session is not impersonated", () => {
    authMocks.useSession.mockReturnValue({
      data: {
        user: {
          id: "u1",
          name: "Regular User",
          email: "user@example.com",
          role: "user",
        },
        session: {
          id: "s1",
          impersonatedBy: null,
        },
      },
    })

    const { container } = render(createElement(ImpersonationBanner))
    expect(container.firstChild).toBeNull()
  })

  it("renders the orange banner and exits impersonation when Log out is clicked", () => {
    authMocks.useSession.mockReturnValue({
      data: {
        user: {
          id: "u2",
          name: "Target User",
          email: "target@example.com",
          role: "user",
        },
        session: {
          id: "s2",
          impersonatedBy: "admin-1",
        },
      },
    })

    render(createElement(ImpersonationBanner))

    expect(screen.getByRole("status").textContent).toContain("Target User")
    expect(screen.getByRole("status").textContent).toContain(
      "target@example.com",
    )

    const logoutButton = screen.getByRole("button", { name: /log out/i })
    fireEvent.click(logoutButton)

    expect(authMocks.exitImpersonationOrSignOut).toHaveBeenCalledTimes(1)
    expect(authMocks.exitImpersonationOrSignOut).toHaveBeenCalledWith(true)
  })
})
