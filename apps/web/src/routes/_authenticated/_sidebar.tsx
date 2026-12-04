import { useState } from "react"
import {
  Link,
  Outlet,
  createFileRoute,
  useLocation,
} from "@tanstack/react-router"
import { Menu } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@sohizi/ui/avatar"
import { Button } from "@sohizi/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@sohizi/ui/dropdown-menu"
import {
  IconFolderFilled,
  IconLogout,
  IconSettingsFilled,
} from "@tabler/icons-react"
import { getInitials } from "@/features/account/lib"
import { exitImpersonationOrSignOut, useSession } from "@/lib/auth-client"
import { cn } from "@/lib/utils"

export const Route = createFileRoute("/_authenticated/_sidebar")({
  component: RouteComponent,
})

const navigation = [
  {
    label: "My Projects",
    to: "/",
    icon: IconFolderFilled,
    isActive: (pathname: string) => pathname === "/" || pathname === "/create",
  },
  {
    label: "Account Settings",
    to: "/account/profile",
    icon: IconSettingsFilled,
    isActive: (pathname: string) => pathname.startsWith("/account"),
  },
] as const

function RouteComponent() {
  const pathname = useLocation({ select: (location) => location.pathname })

  return (
    <div className="h-full bg-background text-foreground md:flex font-geist">
      <aside className="hidden w-60 shrink-0 flex-col px-4 py-4 md:flex">
        <Link
          to="/"
          className="flex items-center gap-2"
          aria-label="Sohizi home"
        >
          <img
            src="/logo-monochrome-white.svg"
            alt=""
            className="size-8 object-contain relative -top-1"
          />
          <span className="font-display text-base font-medium tracking-tight text-foreground">
            Sohizi lab
          </span>
        </Link>

        <nav aria-label="Main navigation" className="mt-6 space-y-1">
          {navigation.map(({ label, to, icon: Icon, isActive }) => {
            const active = isActive(pathname)
            return (
              <Link
                key={label}
                to={to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative isolate flex items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-sm font-medium outline-none transition-[color,background-color,box-shadow] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active
                    ? "bg-primary/12 font-semibold text-primary shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.28),0_0_16px_-8px_var(--primary),0_10px_18px_-14px_rgba(0,0,0,0.9)] backdrop-blur-md backdrop-saturate-150"
                    : "text-muted-foreground hover:bg-card hover:text-foreground",
                )}
              >
                {active ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-xl bg-[linear-gradient(135deg,rgba(255,255,255,0.45)_0%,transparent_20%,transparent_80%,rgba(255,255,255,0.28)_100%)] p-[0.5px] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-3/5 bg-[radial-gradient(120%_100%_at_50%_0%,rgba(255,255,255,0.34),transparent_70%)]"
                    />
                  </>
                ) : null}
                <Icon className="relative size-4" aria-hidden="true" />
                <span
                  className={cn(
                    "relative",
                    active && "[text-shadow:0_1px_1px_rgba(0,0,0,0.35)]",
                  )}
                >
                  {label}
                </span>
              </Link>
            )
          })}
        </nav>
        <LogoutButton className="mt-auto" />
      </aside>

      <div className="min-w-0 flex-1 overflow-y-auto bg-card rounded-2xl mt-4 mr-4 relative">
        <header className="flex h-16 sticky top-0 z-10 items-center justify-between backdrop-blur-sm px-4 sm:px-6 lg:px-10 md:hidden">
          <div className="flex items-center gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48 md:hidden">
                {navigation.map(({ label, to, icon: Icon, isActive }) => (
                  <DropdownMenuItem key={label} asChild>
                    <Link
                      to={to}
                      aria-current={isActive(pathname) ? "page" : undefined}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {label}
                    </Link>
                  </DropdownMenuItem>
                ))}
                <LogoutMenuItem />
              </DropdownMenuContent>
            </DropdownMenu>
            <Link
              to="/"
              className="flex items-center gap-2 md:hidden"
              aria-label="Sohizi home"
            >
              <img src="/logo.svg" alt="" className="size-8 object-contain" />
              <span className="font-semibold tracking-tight">Sohizi Lab</span>
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function useSignOut() {
  const { data: session } = useSession()
  const [signingOut, setSigningOut] = useState(false)
  const isImpersonating = Boolean(session?.session.impersonatedBy)

  const signOut = async () => {
    setSigningOut(true)
    await exitImpersonationOrSignOut(isImpersonating)
  }

  return { signingOut, signOut }
}

function LogoutButton({ className }: { className?: string }) {
  const { data: session } = useSession()
  const { signingOut, signOut } = useSignOut()
  const user = session?.user

  return (
    <button
      type="button"
      disabled={signingOut}
      onClick={() => void signOut()}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border border-border px-2.5 py-2 text-sm font-medium transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50",
        className,
      )}
    >
      <Avatar>
        <AvatarImage src={user?.image ?? undefined} alt="" />
        <AvatarFallback className="text-xs">
          {getInitials(user?.name)}
        </AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1 truncate text-left">
        {signingOut ? "Signing out..." : "Log out"}
      </span>
      <IconLogout
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </button>
  )
}

function LogoutMenuItem() {
  const { signingOut, signOut } = useSignOut()

  return (
    <DropdownMenuItem
      variant="destructive"
      disabled={signingOut}
      onClick={() => void signOut()}
    >
      <IconLogout className="size-4" aria-hidden="true" />
      {signingOut ? "Signing out..." : "Log out"}
    </DropdownMenuItem>
  )
}
