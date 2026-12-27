import { Icon, Segment, cn } from "@sohizi/ui-v2"
import { useNavigate } from "@tanstack/react-router"

export type SettingsSection = "profile" | "billing" | "cookies"

const SECTIONS: ReadonlyArray<{
  id: SettingsSection
  label: string
  to: "/settings/profile" | "/settings/billing" | "/settings/cookies"
}> = [
  { id: "profile", label: "Profile", to: "/settings/profile" },
  { id: "billing", label: "Billing", to: "/settings/billing" },
  { id: "cookies", label: "Cookies", to: "/settings/cookies" },
]

/** One centered column: title, section tabs, then the cards (Figma "Settings"). */
export function SettingsLayout({
  active,
  children,
}: {
  active: SettingsSection
  children: React.ReactNode
}) {
  const navigate = useNavigate()
  return (
    <main className="min-w-0 flex-1 overflow-y-auto rounded-lg bg-bg-canvas p-5 sm:p-10">
      <div className="mx-auto flex w-full max-w-180 flex-col gap-8">
        <header className="flex flex-col gap-1">
          <h1 className="text-[1.75rem] leading-8.5 tracking-[-0.02em]">
            Settings
          </h1>
          <p className="text-[0.875rem] leading-5.25 text-text-secondary">
            Manage your profile, workspace, and plan.
          </p>
        </header>
        <div className="flex flex-col gap-6">
          <nav
            aria-label="Settings"
            className="flex w-fit gap-0.5 rounded-full border border-border-subtle bg-surface-2 p-1"
          >
            {SECTIONS.map((section) => (
              <Segment
                key={section.id}
                label={section.label}
                selected={section.id === active}
                aria-current={section.id === active ? "page" : undefined}
                onClick={() => void navigate({ to: section.to })}
              />
            ))}
          </nav>
          <div className="flex flex-col gap-4">{children}</div>
        </div>
      </div>
    </main>
  )
}

export function SettingsCard({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <section
      className={cn(
        "flex w-full flex-col gap-4 rounded-lg border border-border-subtle bg-surface-1 p-6",
        className,
      )}
    >
      {children}
    </section>
  )
}

/** Title and helper text at the top of a card. */
export function CardHeading({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <h2 className="text-[1rem] leading-5.5 font-medium tracking-[-0.005em]">
        {title}
      </h2>
      <p className="text-[0.875rem] leading-5.25 text-text-secondary">
        {description}
      </p>
    </div>
  )
}

/** Title and helper text above a group of cards. */
export function SectionHeading({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-[1.25rem] leading-6.5 font-medium tracking-[-0.012em]">
        {title}
      </h2>
      <p className="text-[0.875rem] leading-5.25 text-text-secondary">
        {description}
      </p>
    </div>
  )
}

export function SettingsNotice({
  tone,
  children,
}: {
  tone: "success" | "danger"
  children: React.ReactNode
}) {
  const isDanger = tone === "danger"
  return (
    <div
      role={isDanger ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-md border border-border-subtle px-4 py-3 text-[0.875rem] leading-5.25",
        isDanger ? "bg-status-danger-bg" : "bg-status-success-bg",
      )}
    >
      <Icon
        name={isDanger ? "circle-alert" : "circle-check"}
        size={20}
        className={isDanger ? "text-status-danger" : "text-status-success"}
      />
      <p className="min-w-0 flex-1">{children}</p>
    </div>
  )
}
