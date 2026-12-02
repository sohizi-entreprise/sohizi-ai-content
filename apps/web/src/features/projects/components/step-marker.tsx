import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type Props = {
  step: string
  title: ReactNode
  description?: string
  align?: "left" | "center"
  className?: string
}

export default function StepMarker({
  step,
  title,
  description,
  align = "left",
  className,
}: Props) {
  const isCentered = align === "center"

  return (
    <div
      className={cn(isCentered && "mx-auto max-w-2xl text-center", className)}
    >
      <div
        className={cn(
          "mb-2 flex items-center gap-3",
          isCentered && "justify-center",
        )}
      >
        <span className="h-px w-8 bg-primary/40" />
        <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-primary">
          {step}
        </span>
        {isCentered ? <span className="h-px w-8 bg-primary/40" /> : null}
      </div>
      <h1 className="mb-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
        {title}
      </h1>
      {description && (
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {description}
        </p>
      )}
    </div>
  )
}
