import * as React from "react"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"

export interface DialogProps {
  open: boolean
  onOpenChange?: (open: boolean) => void
  title?: string
  description?: string
  children?: React.ReactNode
  className?: string
  /** "closerequest" keeps a click outside from throwing away a half-filled form. */
  closedby?: "any" | "closerequest" | "none"
  "aria-labelledby"?: string
  "aria-describedby"?: string
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  closedby = "any",
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: DialogProps) {
  const dialogRef = React.useRef<HTMLDialogElement>(null)
  const titleId = React.useId()

  React.useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      closedby={closedby}
      aria-labelledby={ariaLabelledBy ?? (title ? titleId : undefined)}
      aria-describedby={ariaDescribedBy}
      onClose={() => onOpenChange?.(false)}
      className={cn(
        "shadow-float m-auto w-full overscroll-contain max-w-120 rounded-xl border border-glass-edge bg-surface-1 p-6 text-text-primary backdrop:bg-bg-void/65 backdrop:backdrop-blur-xs",
        className,
      )}
    >
      {title || description ? (
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            {title ? (
              <h2
                id={titleId}
                className="text-[1.25rem] leading-6.5 font-medium tracking-[-0.015rem] text-text-primary"
              >
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="text-[0.875rem] leading-5.25 text-text-secondary">
                {description}
              </p>
            ) : null}
          </div>
          <IconButton
            variant="Ghost"
            size="S"
            iconName="x"
            label="Close"
            onClick={() => onOpenChange?.(false)}
          />
        </div>
      ) : null}
      {children}
    </dialog>
  )
}
