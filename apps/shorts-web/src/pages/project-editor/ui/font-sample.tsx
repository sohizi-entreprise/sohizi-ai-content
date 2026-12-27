import { useEffect, useRef, useState } from "react"

const loadedFonts = new Map<string, Promise<string>>()
let nextFontId = 0

/** Registers the file under its own name so it can't replace a font the app uses. */
function loadFontSample(url: string): Promise<string> {
  const cached = loadedFonts.get(url)
  if (cached) return cached
  const name = `font-sample-${nextFontId++}`
  const loading = new FontFace(name, `url("${encodeURI(url)}")`)
    .load()
    .then((font) => {
      document.fonts.add(font)
      return name
    })
  loadedFonts.set(url, loading)
  loading.catch(() => loadedFonts.delete(url))
  return loading
}

/** Text in its own typeface. The font file loads only once the text is near the screen. */
export function FontSample({
  url,
  text,
  className,
}: {
  url: string | null
  text: string
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [fontName, setFontName] = useState<string | null>(null)

  useEffect(() => {
    const element = ref.current
    if (!element || !url) return
    let active = true
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        loadFontSample(url).then(
          (name) => {
            if (active) setFontName(name)
          },
          () => {
            // The text stays readable in the app font.
          },
        )
      },
      { rootMargin: "200px" },
    )
    observer.observe(element)
    return () => {
      active = false
      observer.disconnect()
    }
  }, [url])

  return (
    <span
      ref={ref}
      className={className}
      style={fontName ? { fontFamily: `"${fontName}"` } : undefined}
    >
      {text}
    </span>
  )
}
