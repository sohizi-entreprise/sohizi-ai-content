import { useEffect, useRef } from "react"
import { Icon } from "@sohizi/ui-v2"

/** Sits at the end of a list and asks for the next page when it comes near. */
export function LoadMoreOnScroll({
  loading,
  onLoadMore,
}: {
  loading: boolean
  onLoadMore: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element || loading) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMore()
      },
      { rootMargin: "200px" },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [loading, onLoadMore])

  return (
    <div
      ref={ref}
      className="flex h-10 w-full shrink-0 items-center justify-center"
    >
      {loading ? (
        <Icon
          name="loader"
          size={16}
          className="animate-spin text-text-tertiary"
        />
      ) : null}
    </div>
  )
}
