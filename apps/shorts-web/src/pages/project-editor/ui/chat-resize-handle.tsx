import { useRef } from "react"
import { CHAT_WIDTH } from "../model/use-project-chats"

export function ChatResizeHandle({
  chatWidth,
  onResize,
}: {
  chatWidth: number
  onResize: (width: number) => void
}) {
  const resizeStartRef = useRef<{ x: number; width: number } | null>(null)

  const clampWidth = (width: number) =>
    Math.max(CHAT_WIDTH.min, Math.min(CHAT_WIDTH.max, width))

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize chat"
      aria-valuemin={CHAT_WIDTH.min}
      aria-valuemax={CHAT_WIDTH.max}
      aria-valuenow={chatWidth}
      tabIndex={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        resizeStartRef.current = { x: e.clientX, width: chatWidth }
      }}
      onPointerMove={(e) => {
        const start = resizeStartRef.current
        if (start) onResize(clampWidth(start.width + e.clientX - start.x))
      }}
      onPointerUp={() => {
        resizeStartRef.current = null
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") onResize(clampWidth(chatWidth - 16))
        if (e.key === "ArrowRight") onResize(clampWidth(chatWidth + 16))
      }}
      className="group relative flex w-1 shrink-0 cursor-col-resize touch-none items-center justify-center outline-none"
    >
      <span className="h-10 w-1 rounded-full bg-border-strong transition-colors group-hover:bg-text-tertiary group-focus-visible:bg-border-fire" />
    </div>
  )
}
