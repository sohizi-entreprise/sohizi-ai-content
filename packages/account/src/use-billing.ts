import { useCallback, useEffect, useState } from "react"
import { useSession } from "./auth-client"
import { billingRequest } from "./billing"
import type { BillingSummary, CatalogProduct } from "./billing"

const SETTLE_DELAY_MS = 5000

/** Which app Stripe should send people back to. The server knows the address. */
export type BillingApp = "web" | "shorts"

const messageOf = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause.message : fallback

export function useBilling({
  app,
  onChanged,
}: {
  app: BillingApp
  onChanged?: () => void
}) {
  const { data: session } = useSession()
  const organizationId = session?.session.activeOrganizationId
  const [summary, setSummary] = useState<BillingSummary | null>(null)
  const [products, setProducts] = useState<Array<CatalogProduct>>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!organizationId) return
    setLoading(true)
    try {
      const [nextSummary, nextCatalog] = await Promise.all([
        billingRequest<BillingSummary>("summary"),
        billingRequest<{ products: Array<CatalogProduct> }>("catalog"),
      ])
      setSummary(nextSummary)
      setProducts(nextCatalog.products)
      setError(null)
      onChanged?.()
    } catch (cause) {
      setError(messageOf(cause, "Billing is unavailable"))
    } finally {
      setLoading(false)
    }
    // onChanged is left out so an inline callback does not reload in a loop.
  }, [organizationId])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (
      !organizationId ||
      !new URLSearchParams(window.location.search).has("checkout")
    )
      return
    setNotice(
      "Payment successful. Your credits are being updated and may take a few seconds to appear.",
    )
    void billingRequest("reconcile", {})
      .then(load)
      .catch(() => undefined)
    const timer = window.setTimeout(() => {
      void load()
    }, SETTLE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [organizationId, load])

  const perform = async (key: string, path: string, body: object = {}) => {
    setPending(key)
    setError(null)
    try {
      const result = await billingRequest<{ url?: string }>(path, body)
      if (result.url) {
        window.location.assign(result.url)
        return
      }
      setNotice(
        "Your change was submitted successfully. Your billing details may take a few seconds to update.",
      )
      await load()
    } catch (cause) {
      setError(messageOf(cause, "Billing request failed"))
    } finally {
      setPending(null)
    }
  }

  return {
    organizationId,
    summary,
    products,
    loading,
    pending,
    error,
    notice,
    choosePlan: (productId: string) =>
      summary?.plan
        ? perform(productId, "change-plan", { productId })
        : perform(productId, "checkout", { productId, kind: "plan", app }),
    buyPack: (productId: string, units: number) =>
      perform(productId, "checkout", { productId, kind: "pack", units, app }),
    openPortal: () => perform("portal", "portal", { app }),
    cancelPlan: () => perform("cancel", "cancel"),
    resumePlan: () => perform("resume", "resume"),
  }
}
