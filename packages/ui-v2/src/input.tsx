import * as React from "react"
import { cn } from "./lib/utils"

export type InputFieldState = "Empty" | "Focus" | "Filled" | "Error"

export interface InputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "size"
> {
  label?: string
  helperText?: string
  errorText?: string
  state?: InputFieldState
  lead?: React.ReactNode
  trail?: React.ReactNode
  wrapperClassName?: string
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      wrapperClassName,
      label,
      helperText,
      errorText,
      state,
      lead,
      trail,
      id,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId()
    const inputId = id ?? generatedId
    const isError = state === "Error" || Boolean(errorText)
    const isFocus = state === "Focus"

    return (
      <div className={cn("flex flex-col items-start gap-2", wrapperClassName)}>
        {label ? (
          <label
            htmlFor={inputId}
            className="text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-secondary"
          >
            {label}
          </label>
        ) : null}

        <div
          className={cn(
            "flex h-11 w-full items-center gap-2.5 rounded-md border bg-surface-2 px-3.5 transition-colors focus-within:border-border-fire",
            isError
              ? "border-border-danger focus-within:border-border-danger"
              : isFocus
                ? "border-border-fire"
                : "border-border-subtle",
          )}
        >
          {lead ? (
            <span className="inline-flex shrink-0 text-text-tertiary [&_svg]:size-4">
              {lead}
            </span>
          ) : null}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              "min-w-0 flex-1 bg-transparent text-[0.875rem] leading-5.25 text-text-primary placeholder:text-text-tertiary focus:outline-none disabled:cursor-not-allowed disabled:text-text-disabled",
              className,
            )}
            {...props}
          />
          {trail ? (
            <span className="inline-flex shrink-0 text-text-tertiary">
              {trail}
            </span>
          ) : null}
        </div>

        {errorText || (isError && helperText) ? (
          <p className="text-[0.8125rem] leading-4.5 text-status-danger">
            {errorText ?? helperText}
          </p>
        ) : helperText ? (
          <p className="text-[0.8125rem] leading-4.5 text-text-tertiary">
            {helperText}
          </p>
        ) : null}
      </div>
    )
  },
)
Input.displayName = "Input"

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  helperText?: string
  errorText?: string
  wrapperClassName?: string
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    { className, wrapperClassName, label, helperText, errorText, id, ...props },
    ref,
  ) => {
    const generatedId = React.useId()
    const textareaId = id ?? generatedId
    const isError = Boolean(errorText)

    return (
      <div className={cn("flex flex-col items-start gap-2", wrapperClassName)}>
        {label ? (
          <label
            htmlFor={textareaId}
            className="text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-secondary"
          >
            {label}
          </label>
        ) : null}

        <textarea
          ref={ref}
          id={textareaId}
          className={cn(
            "w-full resize-y rounded-md border bg-surface-2 px-3.5 py-3 text-[0.875rem] leading-5.25 text-text-primary placeholder:text-text-tertiary transition-colors focus:border-border-fire focus:outline-none disabled:cursor-not-allowed disabled:text-text-disabled",
            isError
              ? "border-border-danger focus:border-border-danger"
              : "border-border-subtle",
            className,
          )}
          {...props}
        />

        {errorText ? (
          <p className="text-[0.8125rem] leading-4.5 text-status-danger">
            {errorText}
          </p>
        ) : helperText ? (
          <p className="text-[0.8125rem] leading-4.5 text-text-tertiary">
            {helperText}
          </p>
        ) : null}
      </div>
    )
  },
)
Textarea.displayName = "Textarea"
