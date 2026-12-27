import * as React from "react"
import { Dialog } from "./dialog"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"

export interface ChatTableColumn {
  key: string
  header: string
  widthClass?: string
  cellClass?: string
}

export type ChatTableRow = Record<string, React.ReactNode> | Array<string>

export interface ChatTableProps {
  className?: string
  columns?: ReadonlyArray<ChatTableColumn>
  rows?: ReadonlyArray<ChatTableRow>
  initialRowCount?: number
  showAll?: string
  onCopy?: () => void
  onOpenInPanel?: () => void
}

const DEFAULT_TABLE_COLUMNS: ReadonlyArray<ChatTableColumn> = [
  {
    key: "time",
    header: "Time",
    widthClass: "w-11 shrink-0",
    cellClass: "font-mono text-[0.6875rem] leading-4 text-text-secondary",
  },
  {
    key: "scene",
    header: "Scene",
    widthClass: "w-20 shrink-0",
    cellClass:
      "text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-primary",
  },
  {
    key: "onScreen",
    header: "On screen",
    widthClass: "w-32 min-w-32 shrink-0 grow",
    cellClass: "line-clamp-2 text-[0.8125rem] leading-4.5 text-text-secondary",
  },
]

const DEFAULT_TABLE_ROWS: ReadonlyArray<Array<string>> = [
  [
    "0–6s",
    "A kingdom",
    "Full moon over a castle with lit windows; a red dragon sweeps across.",
  ],
  [
    "6–12s",
    "The knight",
    "An old knight polishes his armour by the fire, alone.",
  ],
  [
    "12–18s",
    "The call",
    "A messenger bird lands with a scroll sealed in red wax.",
  ],
  [
    "18–24s",
    "The road",
    "Hooves thunder across a wooden bridge into the mist.",
  ],
  [
    "24–30s",
    "The gate",
    "Torchlight flickers against iron gates as the horn sounds.",
  ],
]

function getRowCellValue(
  row: ChatTableRow,
  col: ChatTableColumn,
  colIdx: number,
): React.ReactNode {
  if (Array.isArray(row)) {
    return row[colIdx] ?? ""
  }
  return row[col.key] ?? ""
}

export function ChatTable({
  className,
  columns = DEFAULT_TABLE_COLUMNS,
  rows = DEFAULT_TABLE_ROWS,
  initialRowCount = 3,
  showAll,
  onCopy,
  onOpenInPanel,
}: ChatTableProps) {
  const [expanded, setExpanded] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const [panelDialogOpen, setPanelDialogOpen] = React.useState(false)

  const hasOverflow = rows.length > initialRowCount
  const visibleRows =
    expanded || !hasOverflow ? rows : rows.slice(0, initialRowCount)

  const resolvedShowAll =
    showAll ??
    (columns.some((c) => /scene/i.test(c.header))
      ? `Show all ${rows.length} scenes`
      : `Show all ${rows.length} rows`)

  const handleCopy = () => {
    onCopy?.()
    if (typeof navigator !== "undefined") {
      const headerLine = columns.map((c) => c.header).join("\t")
      const bodyLines = rows.map((row) =>
        columns
          .map((col, idx) => {
            const val = getRowCellValue(row, col, idx)
            return typeof val === "string" || typeof val === "number"
              ? String(val)
              : ""
          })
          .join("\t"),
      )
      void navigator.clipboard.writeText([headerLine, ...bodyLines].join("\n"))
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  const handleOpenPanel = () => {
    if (onOpenInPanel) {
      onOpenInPanel()
      return
    }
    setPanelDialogOpen(true)
  }

  return (
    <>
      <div
        className={cn(
          "flex w-full max-w-85 min-w-0 flex-col items-start overflow-hidden rounded-[0.75rem] border border-border-subtle bg-surface-hover",
          className,
        )}
      >
        <div className="w-full min-w-0 overflow-x-auto">
          <div className="flex w-full min-w-max flex-col">
            <div className="flex w-full items-start gap-3 bg-surface-hover px-3 py-2 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-tertiary">
              {columns.map((col, idx) => (
                <span
                  key={col.key}
                  className={
                    col.widthClass ??
                    (idx === columns.length - 1
                      ? "w-32 min-w-32 shrink-0 grow"
                      : "w-18 shrink-0")
                  }
                >
                  {col.header}
                </span>
              ))}
            </div>

            {visibleRows.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className="flex w-full items-start gap-3 border-t border-border-subtle px-3 py-2.5 wrap-break-word"
              >
                {columns.map((col, colIdx) => {
                  const defaultCellClass =
                    colIdx === 0 && columns.length >= 3
                      ? "font-mono text-[0.6875rem] leading-4 text-text-secondary"
                      : colIdx === 1 && columns.length >= 3
                        ? "text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-primary"
                        : "line-clamp-2 text-[0.8125rem] leading-4.5 text-text-secondary"
                  return (
                    <div
                      key={col.key}
                      className={cn(
                        col.widthClass ??
                          (colIdx === columns.length - 1
                            ? "w-32 min-w-32 shrink-0 grow"
                            : "w-18 shrink-0"),
                        col.cellClass ?? defaultCellClass,
                      )}
                    >
                      {getRowCellValue(row, col, colIdx)}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="flex w-full items-center border-t border-border-subtle py-1.5 pr-1.5 pl-3">
          {hasOverflow || showAll ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex min-w-0 flex-1 cursor-pointer items-center gap-1 text-left text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-secondary transition-colors hover:text-text-primary"
            >
              <span className="truncate">
                {expanded ? "Show less" : resolvedShowAll}
              </span>
              <Icon
                name={expanded ? "chevron-up" : "chevron-down"}
                size={12}
                className="shrink-0 text-text-secondary"
              />
            </button>
          ) : (
            <div className="flex-1" />
          )}

          <IconButton
            variant="Ghost"
            size="S"
            iconName={copied ? "check" : "copy"}
            label="Copy table"
            onClick={handleCopy}
          />
          <IconButton
            variant="Ghost"
            size="S"
            iconName="maximize"
            label="Open in panel"
            onClick={handleOpenPanel}
          />
        </div>
      </div>

      <Dialog
        open={panelDialogOpen}
        onOpenChange={setPanelDialogOpen}
        title="Table view"
        className="max-w-170"
      >
        <div className="overflow-x-auto rounded-[0.75rem] border border-border-subtle bg-surface-hover">
          <div className="flex w-full min-w-max flex-col">
            <div className="flex w-full items-start gap-4 bg-surface-hover px-4 py-2.5 text-[0.75rem] leading-4 font-medium text-text-tertiary">
              {columns.map((col, idx) => (
                <span
                  key={col.key}
                  className={
                    col.widthClass ??
                    (idx === columns.length - 1
                      ? "w-32 min-w-32 shrink-0 grow"
                      : "w-24 shrink-0")
                  }
                >
                  {col.header}
                </span>
              ))}
            </div>
            {rows.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className="flex w-full items-start gap-4 border-t border-border-subtle px-4 py-3 wrap-break-word"
              >
                {columns.map((col, colIdx) => (
                  <div
                    key={col.key}
                    className={cn(
                      col.widthClass ??
                        (colIdx === columns.length - 1
                          ? "w-32 min-w-32 shrink-0 grow"
                          : "w-24 shrink-0"),
                      colIdx === 0 && columns.length >= 3
                        ? "font-mono text-[0.6875rem] leading-4 text-text-secondary"
                        : colIdx === 1 && columns.length >= 3
                          ? "text-[0.75rem] leading-4 font-medium text-text-primary"
                          : "text-[0.8125rem] leading-4.5 text-text-secondary",
                    )}
                  >
                    {getRowCellValue(row, col, colIdx)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </Dialog>
    </>
  )
}
