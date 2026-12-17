# Motion Graphics, Kinetic Typography & Normal Video/Audio Media

## 1. Combining Normal Video (`video` / `audio`) with Motion Graphics

HyperFrames excels at hybrid timelines where live-action `<video>` and `<audio>` clips sit on lower `zIndex` tracks while `three-scene` and `motion-graphic` overlays composite on top:

- **Video Clips (`spec.kind = "video"`)**:
  - Always set `hasAudio: false` (compiles to `muted`) unless the video's embedded audio track should play (`hasAudio: true` -> `data-has-audio="true"`).
  - Use `mediaStart` to trim the source in-point.
  - Use `speedRamp` (`[{ "t": 0, "v": 1 }, { "t": 1.5, "v": 3.0 }, { "t": 3.0, "v": 0.6 }]`) for dynamic speed ramping.
  - Use `colorGrading` (`adjust`, `details.grain`, `details.vignette`, `effects.bloom`, `effects.chromaticAberration`) to grade footage.
- **Layering Over Video**:
  - Give `<video>` clips `zIndex: 5`.
  - Give 3D overlays (`three-scene` with `transparentBackground: true`) `zIndex: 15`.
  - Give `motion-graphic` lower-thirds, kinetic callouts, and HUD cards `zIndex: 25` with `background: undefined` (transparent) so the video and 3D layers show through!

## 2. Kinetic Typography & UI Cards (`motion-graphic`)

- **Word & Character Staggers**:
  Set `splitBy: "words"` or `"chars"` on headline `text` elements with `enter: { preset: "fade-up" | "scale-pop", stagger: 0.06, duration: 0.65, ease: "power3.out" }`.
- **Animated Metrics (`type: "counter"`)**:
  Use `counter: { from: 0, to: 99.4, decimals: 1, prefix: "", suffix: "%", duration: 1.8, ease: "expo.out" }` for data-driven callouts.
- **Frosted Glass Cards & Badges (`type: "card"` / `"badge"`)**:
  Use `backdropBlur: 16`, `backgroundColor: "rgba(15, 23, 42, 0.58)"`, `borderColor: "rgba(255, 255, 255, 0.16)"`, `borderRadius: 20` to create crisp Apple/Linear-style glass UI panels.
- **Custom Escape Hatch (`customFragment`)**:
  When building bespoke SVG diagrams, animated paths (`stroke-dasharray` / `stroke-dashoffset`), or custom DOM structures, provide `customFragment: { html, css, timelineJs }`. Inside `timelineJs`, attach tweens to `tl` at offset `clipStart + localOffset`.
