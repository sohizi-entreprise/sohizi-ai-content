// Runs in the page before any other script. Videos only note where they were
// asked to seek; the frame itself arrives as an image beside the video, which
// is how the HyperFrames renderer supplies frames and what its runtime reads.
;(() => {
  const STYLES = [
    "object-fit",
    "object-position",
    "z-index",
    "opacity",
    "filter",
    "mix-blend-mode",
    "backdrop-filter",
    "border-width",
    "border-style",
    "border-color",
    "border-radius",
    "overflow",
    "clip-path",
    "mask",
    "mask-image",
    "mask-size",
    "mask-position",
    "mask-repeat",
    "transform",
    "transform-origin",
    "translate",
    "rotate",
    "scale",
  ]
  const native = Object.getOwnPropertyDescriptor(
    HTMLMediaElement.prototype,
    "currentTime",
  )
  const asked = new WeakMap()
  const live = new WeakSet()
  const isHeld = (el) => el.tagName === "VIDEO" && !live.has(el)

  Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
    ...native,
    get() {
      return isHeld(this) && asked.has(this)
        ? asked.get(this)
        : native.get.call(this)
    },
    set(time) {
      if (isHeld(this)) asked.set(this, time)
      else native.set.call(this, time)
    },
  })

  const isVisible = (el) => getComputedStyle(el).visibility === "visible"
  const videos = () => [...document.querySelectorAll("video")]

  window.__stills = {
    /** The source frame that each visible video needs right now. */
    wanted() {
      return videos().flatMap((video, index) =>
        isVisible(video) && video.getAttribute("src")
          ? [
              {
                index,
                src: video.getAttribute("src"),
                time: asked.get(video) ?? 0,
              },
            ]
          : [],
      )
    },
    /** Hands a video back to the browser, which then seeks it as usual. */
    release(indexes) {
      for (const index of indexes) {
        const video = videos()[index]
        if (live.has(video)) continue
        live.add(video)
        if (asked.has(video)) native.set.call(video, asked.get(video))
      }
    },
    async show(stills) {
      const shown = new Map(stills.map(({ index, url }) => [index, url]))
      const grading = window.__hf?.colorGrading
      const decodes = []
      videos().forEach((video, index) => {
        if (live.has(video)) return
        const url = shown.get(index)
        let img = video.__still
        if (!url) {
          img?.style.setProperty("visibility", "hidden", "important")
          grading?.setSourceVisibility?.(video, false)
          return
        }
        const style = getComputedStyle(video)
        const box = {
          left: video.offsetLeft,
          top: video.offsetTop,
          width: video.offsetWidth,
          height: video.offsetHeight,
        }
        if (!img) {
          img = document.createElement("img")
          img.className = "__render_frame__"
          img.id = `__render_frame_${window.__hfMediaId?.(video) || video.id}__`
          img.decoding = "sync"
          video.after(img)
          video.__still = img
        }
        for (const name of STYLES) {
          img.style.setProperty(name, style.getPropertyValue(name))
        }
        Object.assign(img.style, {
          position: "absolute",
          inset: "auto",
          boxSizing: "border-box",
          pointerEvents: "none",
        })
        for (const side in box) img.style[side] = `${box[side]}px`
        if (img.getAttribute("src") !== url) {
          img.src = url
          decodes.push(img.decode())
        }
        video.style.setProperty("visibility", "hidden", "important")
        img.style.setProperty("visibility", "visible")
        grading?.setSourceVisibility?.(video, true)
      })
      await Promise.all(decodes)
      if (shown.size > 0) grading?.redraw?.()
    },
  }
})()
