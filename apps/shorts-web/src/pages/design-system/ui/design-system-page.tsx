import { Link } from "@tanstack/react-router"
import { Badge, Button, Icon, LogoLockup } from "@sohizi/ui-v2"
import { FoundationsSections } from "./foundations-sections"
import { KoliMarkdownSections } from "./koli-markdown-sections"
import { StudioSections } from "./studio-sections"

export function DesignSystemPage() {
  return (
    <div className="min-h-screen bg-bg-canvas text-text-primary">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border-subtle bg-surface-1/90 px-8 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <LogoLockup style="Fire" className="h-7 w-27" />
          <Badge tone="Koli" label="Design System v2 (Figma 5:2)" />
        </div>
        <div className="flex items-center gap-3">
          <Link to="/projects">
            <Button
              variant="Dark"
              size="S"
              label="Back to Studio"
              lead={<Icon name="arrow-left" size={14} />}
            />
          </Link>
        </div>
      </header>

      <main className="mx-auto flex max-w-340 flex-col gap-14 px-8 py-12">
        <FoundationsSections />
        <StudioSections />
        <KoliMarkdownSections />
      </main>
    </div>
  )
}
