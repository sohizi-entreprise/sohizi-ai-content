import { afterEach, describe, expect, it } from "bun:test"
import { randomUUID } from "node:crypto"
import { hashPassword } from "better-auth/crypto"
import { inArray } from "drizzle-orm"
import { db } from "@/db"
import { account, user } from "@/db/schema"
import { auth } from "./auth"

const PASSWORD = "TestPassword123!"
const CREDENTIAL_ISSUER = "local:credential"

const extractCookies = (headers: Headers): Map<string, string> => {
  const map = new Map<string, string>()
  const setCookies =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : (headers.get("set-cookie")?.split(/,(?=\s*[^;,\s]+=)/g) ?? [])

  for (const raw of setCookies) {
    const firstSegment = raw.split(";")[0]?.trim()
    if (!firstSegment) continue
    const eqIdx = firstSegment.indexOf("=")
    if (eqIdx <= 0) continue
    const name = firstSegment.slice(0, eqIdx).trim()
    const value = firstSegment.slice(eqIdx + 1).trim()
    if (value) {
      map.set(name, value)
    } else {
      map.delete(name)
    }
  }
  return map
}

const serializeCookieHeader = (cookies: Map<string, string>): string =>
  Array.from(cookies.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ")

describe("Better Auth admin impersonation", () => {
  const createdUserIds: Array<string> = []

  afterEach(async () => {
    if (createdUserIds.length > 0) {
      await db.delete(user).where(inArray(user.id, createdUserIds))
      createdUserIds.length = 0
    }
  })

  const seedUser = async (role: "admin" | "user", label: string) => {
    const id = randomUUID()
    const email = `impersonation-${label.toLowerCase()}-${id}@sohizi.test`
    const passwordHash = await hashPassword(PASSWORD)

    await db.insert(user).values({
      id,
      name: `Test ${label}`,
      email,
      emailVerified: true,
      role,
    })
    createdUserIds.push(id)

    await db.insert(account).values({
      id: randomUUID(),
      userId: id,
      accountId: id,
      providerId: "credential",
      issuer: CREDENTIAL_ISSUER,
      password: passwordHash,
    })

    return { id, email }
  }

  it("allows an admin to list users, impersonate a regular user, and stop impersonating back to the admin session", async () => {
    const adminUser = await seedUser("admin", "Admin")
    const targetUser = await seedUser("user", "Target")
    const otherAdmin = await seedUser("admin", "OtherAdmin")

    // 1. Sign in as admin
    const signInRes = await auth.handler(
      new Request("http://localhost:8000/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminUser.email, password: PASSWORD }),
      }),
    )
    expect(signInRes.status).toBe(200)
    const jar = extractCookies(signInRes.headers)

    // 2. List users via /api/auth/admin/list-users
    const listRes = await auth.handler(
      new Request(
        `http://localhost:8000/api/auth/admin/list-users?searchValue=${encodeURIComponent(targetUser.email)}&searchField=email&searchOperator=contains`,
        {
          method: "GET",
          headers: { Cookie: serializeCookieHeader(jar) },
        },
      ),
    )
    expect(listRes.status).toBe(200)
    const listBody = (await listRes.json()) as {
      users: Array<{ id: string; email: string; role: string }>
      total: number
    }
    expect(listBody.users.some((u) => u.id === targetUser.id)).toBe(true)

    // 3. Reject impersonating another admin
    const forbiddenAdminRes = await auth.handler(
      new Request("http://localhost:8000/api/auth/admin/impersonate-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: serializeCookieHeader(jar),
        },
        body: JSON.stringify({ userId: otherAdmin.id }),
      }),
    )
    expect(forbiddenAdminRes.status).toBe(403)

    // 4. Impersonate the regular target user
    const impersonateRes = await auth.handler(
      new Request("http://localhost:8000/api/auth/admin/impersonate-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: serializeCookieHeader(jar),
        },
        body: JSON.stringify({ userId: targetUser.id }),
      }),
    )
    expect(impersonateRes.status).toBe(200)
    for (const [k, v] of extractCookies(impersonateRes.headers)) {
      jar.set(k, v)
    }

    // 5. Verify active session is now the target user with impersonatedBy = adminUser.id
    const currentSession = await auth.api.getSession({
      headers: new Headers({ Cookie: serializeCookieHeader(jar) }),
    })
    expect(currentSession?.user.id).toBe(targetUser.id)
    expect(currentSession?.user.role).toBe("user")
    expect(currentSession?.session.impersonatedBy).toBe(adminUser.id)

    // 6. Stop impersonating and verify admin session is restored
    const stopRes = await auth.handler(
      new Request("http://localhost:8000/api/auth/admin/stop-impersonating", {
        method: "POST",
        headers: { Cookie: serializeCookieHeader(jar) },
      }),
    )
    expect(stopRes.status).toBe(200)
    for (const [k, v] of extractCookies(stopRes.headers)) {
      jar.set(k, v)
    }

    const restoredSession = await auth.api.getSession({
      headers: new Headers({ Cookie: serializeCookieHeader(jar) }),
    })
    expect(restoredSession?.user.id).toBe(adminUser.id)
    expect(restoredSession?.user.role).toBe("admin")
    expect(restoredSession?.session.impersonatedBy ?? null).toBeNull()
  })
})
