import { Icon, cn } from "@sohizi/ui-v2"
import type { HfTodoItem, HfTodoStatus } from "@/shared/api"

function isCompletedStatus(status: HfTodoStatus): boolean {
  return status === "done" || status === "completed"
}

function isFailedStatus(status: HfTodoStatus): boolean {
  return status === "failed" || status === "cancelled"
}

export function ChatTodosBlock({
  todos,
  className,
}: {
  todos: ReadonlyArray<HfTodoItem>
  className?: string
}) {
  if (todos.length === 0) return null

  const completedCount = todos.filter((item) =>
    isCompletedStatus(item.status),
  ).length

  return (
    <div
      aria-label="Production checklist"
      className={cn(
        "flex flex-col gap-1.5 rounded-md border border-border-subtle bg-surface-2 px-3 py-2.5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[0.75rem] leading-4 font-medium text-text-secondary">
          Plan
        </span>
        <span className="text-[0.75rem] leading-4 tabular-nums text-text-tertiary">
          {completedCount}/{todos.length}
        </span>
      </div>

      <ul className="flex flex-col gap-1">
        {todos.map((item) => {
          const done = isCompletedStatus(item.status)
          const inProgress = item.status === "in_progress"
          const failed = isFailedStatus(item.status)

          return (
            <li
              key={item.id}
              className="flex min-w-0 items-start gap-2 text-[0.8125rem] leading-4.5"
            >
              <span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                {done ? (
                  <Icon
                    name="circle-check"
                    size={14}
                    className="text-status-success"
                  />
                ) : inProgress ? (
                  <Icon
                    name="loader"
                    size={14}
                    className="animate-spin text-text-koli"
                  />
                ) : failed ? (
                  <Icon
                    name="circle-alert"
                    size={14}
                    className="text-status-danger"
                  />
                ) : (
                  <span className="h-2.5 w-2.5 rounded-full border border-border-strong" />
                )}
              </span>

              <span
                className={cn(
                  "min-w-0 flex-1 wrap-break-word",
                  done
                    ? "text-text-tertiary line-through"
                    : inProgress
                      ? "font-medium text-text-primary"
                      : "text-text-secondary",
                )}
              >
                {item.task}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
