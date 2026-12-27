export function Section({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[1.75rem] leading-8.5 font-normal tracking-[-0.035rem] text-text-primary">
          {title}
        </h2>
        {subtitle ? (
          <p className="text-[0.875rem] leading-5.25 text-text-secondary">
            {subtitle}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-6 rounded-xl border border-border-subtle bg-surface-1 p-8">
        {children}
      </div>
    </section>
  )
}
