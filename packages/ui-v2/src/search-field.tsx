import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"

export interface SearchFieldProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "size"
> {
  shortcut?: string
}

export const SearchField = React.forwardRef<HTMLInputElement, SearchFieldProps>(
  ({ className, placeholder = "Search", shortcut = "/", ...props }, ref) => {
    return (
      <div
        className={cn(
          "flex h-10 w-60 items-center gap-2.5 rounded-full border border-border-subtle bg-surface-2 pr-2 pl-3.5 transition-colors focus-within:border-border-fire",
          className,
        )}
      >
        <Icon name="search" size={16} className="text-text-tertiary" />
        <input
          ref={ref}
          type="search"
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-[0.875rem] leading-5.25 text-text-primary placeholder:text-text-tertiary focus:outline-none"
          {...props}
        />
        {shortcut ? (
          <kbd className="flex size-6 shrink-0 items-center justify-center rounded-xs bg-surface-4 font-mono text-[0.6875rem] leading-4 text-text-tertiary">
            {shortcut}
          </kbd>
        ) : null}
      </div>
    )
  },
)
SearchField.displayName = "SearchField"
