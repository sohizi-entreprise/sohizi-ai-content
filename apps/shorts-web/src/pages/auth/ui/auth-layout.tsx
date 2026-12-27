import { LogoLockup } from "@sohizi/ui-v2"

/** Artwork on the left, a narrow form on the right (Figma "Sign in"). */
export function AuthLayout({
  title,
  description,
  children,
}: {
  title: string
  description?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <main className="flex min-h-screen gap-2 bg-bg-void p-2 text-text-primary">
      <section
        aria-hidden
        className="sticky top-2 hidden h-[calc(100vh-1rem)] min-w-0 flex-1 flex-col justify-between overflow-hidden rounded-xl bg-[url(/auth/burning-city.jpg)] bg-cover bg-center lg:flex"
      >
        <div className="p-8">
          <LogoLockup style="Light" height={40} />
        </div>
        <div className="flex flex-col gap-3 bg-linear-to-b from-transparent to-bg-void/88 px-8 pt-30 pb-9">
          <p className="text-[3.5rem] leading-15 tracking-[-0.03em]">
            From brief to
            <br />
            final cut.
          </p>
          <p className="text-[1.0625rem] leading-6.75 text-track-voice">
            Direct one to three minute stories with AI, motion graphics and
            stock footage.
          </p>
        </div>
      </section>
      <section className="flex min-w-0 flex-1 items-center justify-center px-4 py-10">
        <div className="flex w-full max-w-95 flex-col gap-4">
          <LogoLockup style="Fire" height={32} className="mb-4 lg:hidden" />
          <header className="flex flex-col gap-2 pb-3">
            <h1 className="text-[2.5rem] leading-11.5 tracking-[-0.025em]">
              {title}
            </h1>
            {description ? (
              <p className="text-[0.875rem] leading-5.25 text-text-secondary">
                {description}
              </p>
            ) : null}
          </header>
          {children}
        </div>
      </section>
    </main>
  )
}
