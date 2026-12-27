import { AppSidebar } from "./app-sidebar"
import type { SidebarNav } from "@sohizi/ui-v2"

export function StudioLayout({
  activeNav,
  children,
}: {
  activeNav: SidebarNav
  children: React.ReactNode
}) {
  return (
    <div className="flex h-screen gap-2 bg-bg-void p-2 text-text-primary">
      <AppSidebar activeNav={activeNav} />
      {children}
    </div>
  )
}
