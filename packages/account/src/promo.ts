export const PENDING_PROMO_STORAGE_KEY = "sohizi_pending_promo_code"

export type PromoInfo = {
  code: string
  credits: number
  description: string
}

const promoUrl = (code: string) =>
  `/api/promo-links/${encodeURIComponent(code)}`

export function promoCodeFromUrl(): string | null {
  return (
    new URLSearchParams(window.location.search).get("promo")?.trim() || null
  )
}

export function pendingPromoCode(): string | null {
  return sessionStorage.getItem(PENDING_PROMO_STORAGE_KEY)?.trim() || null
}

/** Returns the promo and remembers it for the rest of the visit. */
export async function fetchPromo(
  code: string,
): Promise<{ promo: PromoInfo } | { promo: null; status: number }> {
  const response = await fetch(promoUrl(code), { credentials: "include" })
  if (!response.ok) return { promo: null, status: response.status }
  const promo = (await response.json()) as PromoInfo
  sessionStorage.setItem(PENDING_PROMO_STORAGE_KEY, promo.code)
  return { promo }
}

export async function claimPromo(code: string): Promise<void> {
  await fetch(`${promoUrl(code)}/claim`, {
    method: "POST",
    credentials: "include",
  }).catch(() => undefined)
}

export function promoRequestOptions(promo: PromoInfo | null) {
  return promo ? { headers: { "x-promo-code": promo.code } } : undefined
}
