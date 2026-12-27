import {
  exitImpersonationOrSignOut,
  getInitials,
  useSession,
} from "@sohizi/account"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { billingSummaryQueryOptions, getCreditsView } from "./credits"

/** The account parts that both sidebars show: credits, name and menu actions. */
export function useAccountSidebar() {
  const navigate = useNavigate()
  const { data: session } = useSession()
  const { data: summary } = useQuery(billingSummaryQueryOptions())
  const credits = summary ? getCreditsView(summary) : null

  return {
    credits: credits
      ? {
          amount: credits.amount,
          progress: credits.progress,
          onAdd: () => void navigate({ to: "/settings/billing" }),
        }
      : undefined,
    userName: session?.user.name || "Account",
    userInitials: getInitials(session?.user.name),
    onSettings: () => void navigate({ to: "/settings/profile" }),
    onSignOut: () =>
      void exitImpersonationOrSignOut(
        Boolean(session?.session.impersonatedBy),
        "/",
      ),
  }
}
