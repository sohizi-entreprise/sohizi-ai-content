import { useState } from "react"
import { LogOut, UserCheck } from "lucide-react"
import { Button } from "@sohizi/ui/button"
import { exitImpersonationOrSignOut, useSession } from "@/lib/auth-client"

export function ImpersonationBanner() {
  const { data: session } = useSession()
  const [exiting, setExiting] = useState(false)

  const impersonatedBy = session?.session.impersonatedBy
  if (!session || !impersonatedBy) {
    return null
  }

  const handleExit = async () => {
    if (exiting) return
    setExiting(true)
    await exitImpersonationOrSignOut(true)
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="z-50 flex shrink-0 items-center justify-between gap-4 border-b border-orange-600/40 bg-orange-500 px-4 py-1.5 text-xs font-medium text-white shadow-sm"
    >
      <div className="flex min-w-0 items-center gap-2">
        <UserCheck className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">
          Impersonating{" "}
          <strong className="font-semibold">
            {session.user.name || "Unnamed user"}
          </strong>{" "}
          ({session.user.email})
        </span>
      </div>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={exiting}
        onClick={() => void handleExit()}
        className="h-6 shrink-0 gap-1.5 bg-white/95 px-2.5 text-xs font-semibold text-orange-950 hover:bg-white cursor-pointer"
      >
        <LogOut className="size-3" aria-hidden="true" />
        {exiting ? "Returning to admin…" : "Log out"}
      </Button>
    </div>
  )
}
