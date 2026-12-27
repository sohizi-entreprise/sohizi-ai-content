export type BillingSummary = {
  organizationId: string
  canManage: boolean
  plan: null | {
    id: string | null
    name: string | null
    status: string
    allowance: string | null
    periodEnd: string | null
    cancelAtPeriodEnd: boolean
    pendingProductId: string | null
  }
  balance: string
  includedBalance: string
  purchasedBalance: string
  includedExpiresAt: string | null
  purchasedExpiresAt: string | null
}

export async function billingRequest<T>(
  path: string,
  body?: object,
): Promise<T> {
  const response = await fetch(`/api/billing/${path}`, {
    method: body ? "POST" : "GET",
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as {
      message?: string
      error?: string
    } | null
    throw new Error(error?.message ?? error?.error ?? "Billing request failed")
  }
  return response.json() as Promise<T>
}

const MONTH_NAMES = [
  "Jan.",
  "Feb.",
  "March",
  "April",
  "May",
  "June",
  "July",
  "Aug.",
  "Sept.",
  "Oct.",
  "Nov.",
  "Dec.",
] as const

/** For balances and plans: whole credits, never more than there are. */
export const formatCredits = (amount: string | number) =>
  Math.floor(Number(amount)).toLocaleString("en-US")

/** For what something costs, which is often a fraction of a credit. */
export const formatCreditCost = (amount: string | number) => {
  const credits = Number(amount)
  if (credits > 0 && credits < 0.1) return "<0.1"
  return credits.toLocaleString("en-US", { maximumFractionDigits: 1 })
}

export const formatDate = (value: string | null) => {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`
}

export const CREDIT_STEP = 50
const CREDIT_SLIDER_MAX = 15_000

export type CatalogProduct = {
  id: string
  name: string
  description: string | null
  kind: "plan" | "pack"
  credits: number | null
  planTier: number | null
  priceAmount: number | null
  currency: string | null
  unitAmount: number | null
  minimumUnits: number | null
  maximumUnits: number | null
}

export const formatPrice = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
  }).format(amount / 100)

export function packSliderBounds(product: CatalogProduct) {
  const minimum = product.minimumUnits ?? 1
  const min = Math.ceil(minimum / CREDIT_STEP) * CREDIT_STEP
  const cap = Math.min(
    CREDIT_SLIDER_MAX,
    product.maximumUnits ?? CREDIT_SLIDER_MAX,
  )
  return { min, max: Math.max(min, cap) }
}

/** Plans that can be shown, cheapest tier first. */
export function listPlans(products: Array<CatalogProduct>) {
  return products
    .filter(
      (product) =>
        product.kind === "plan" &&
        product.priceAmount != null &&
        product.currency != null &&
        product.credits != null,
    )
    .sort(
      (a, b) =>
        (a.planTier ?? Number.MAX_SAFE_INTEGER) -
        (b.planTier ?? Number.MAX_SAFE_INTEGER),
    )
}

export function listPacks(products: Array<CatalogProduct>) {
  return products.filter(
    (product) =>
      product.kind === "pack" &&
      product.unitAmount != null &&
      product.currency != null,
  )
}

export function comparePlan(
  product: CatalogProduct,
  products: Array<CatalogProduct>,
  summary: BillingSummary | null,
) {
  const plan = summary?.plan
  const currentTier = products.find(({ id }) => id === plan?.id)?.planTier
  const comparable =
    Boolean(plan) && currentTier != null && product.planTier != null
  return {
    isCurrent: plan?.id === product.id,
    isUpgrade: comparable && product.planTier! > currentTier,
    isDowngrade: comparable && product.planTier! < currentTier,
    isSameTier: Boolean(plan) && currentTier === product.planTier,
  }
}

/** Whether `units` can be bought, and the nearest amount the slider can show. */
export function packSelection(product: CatalogProduct, units: string) {
  const { min, max } = packSliderBounds(product)
  const requested = Number(units)
  return {
    min,
    max,
    requested,
    valid:
      Number.isSafeInteger(requested) &&
      requested >= (product.minimumUnits ?? 1) &&
      requested <= max,
    selected: Math.min(max, Math.max(min, requested || min)),
  }
}
