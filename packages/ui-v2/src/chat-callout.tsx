import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"

export interface ChatCalloutProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string
  body?: string
}

export function ChatCallout({
  className,
  title = "Heads up",
  body = "The script and storyboard in this project describe a different video. Only the timeline matches what plays.",
  children,
  ...props
}: ChatCalloutProps) {
  return (
    <div
      className={cn(
        "flex w-full max-w-85 min-w-0 items-start gap-2.5 rounded-[0.75rem] border border-visual-still/20 bg-visual-still/6 p-3",
        className,
      )}
      {...props}
    >
      <Icon
        name="circle-alert"
        size={14}
        className="mt-0.5 shrink-0 text-visual-still"
      />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5 wrap-break-word">
        {title ? (
          <p className="m-0 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-primary">
            {title}
          </p>
        ) : null}
        <div className="w-full min-w-0 text-[0.8125rem] leading-4.5 wrap-break-word text-text-secondary [&_p]:m-0">
          {children ?? body}
        </div>
      </div>
    </div>
  )
}
