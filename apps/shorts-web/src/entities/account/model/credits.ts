import { billingRequest, formatCredits } from "@sohizi/account"
import { queryOptions } from "@tanstack/react-query"
import type { BillingSummary } from "@sohizi/account"

export const billingSummaryKey = ["billing-summary"] as const

export const billingSummaryQueryOptions = () =>
  queryOptions({
    queryKey: billingSummaryKey,
    queryFn: () => billingRequest<BillingSummary>("summary"),
  })

export type CreditsView = {
  amount: string
  /** The plan's monthly credits, unless extra credits push the balance past it. */
  allowance: string | null
  /** How much is left, from 0 to 100. */
  progress: number
}

export function getCreditsView(
  summary: Pick<BillingSummary, "balance" | "plan">,
): CreditsView {
  const balance = Number(summary.balance)
  const allowance = Number(summary.plan?.allowance ?? 0)
  const amount = formatCredits(summary.balance)
  if (allowance <= 0 || balance > allowance) {
    return { amount, allowance: null, progress: balance > 0 ? 100 : 0 }
  }
  return {
    amount,
    allowance: formatCredits(allowance),
    progress: (Math.max(0, balance) / allowance) * 100,
  }
}
