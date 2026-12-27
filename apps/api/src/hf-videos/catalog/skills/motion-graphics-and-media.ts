export const motionGraphicsAndMediaSkill = `# Motion Graphics, Kinetic Typography & Normal Video/Audio Media

## 1. Combining Normal Video (\`video\` / \`audio\`) with Motion Graphics

HyperFrames excels at hybrid timelines where live-action \`<video>\` and \`<audio>\` clips sit on lower \`zIndex\` tracks while \`three-scene\` and \`motion-graphic\` overlays composite on top:

- **Video & Image Clips (\`spec.kind = "video" | "image"\`)**:
  - Always set \`hasAudio: false\` on \`<video>\` (compiles to \`muted\`) unless the video's embedded audio track should play (\`hasAudio: true\` -> \`data-has-audio="true"\`).
  - Use \`mediaStart\` to trim the source in-point, and \`fadeIn\` / \`fadeOut\` for audio/video fades.
  - Use \`speedRamp\` (\`[{ "t": 0, "v": 1 }, { "t": 1.5, "v": 3.0 }, { "t": 3.0, "v": 0.6 }]\`) for dynamic speed ramping.
  - Use \`objectPosition: { xPercent: 50, yPercent: 25 }\` for focal-point framing when \`fit: "cover"\` crops the asset.
  - Use \`crop: { top: 10, right: 5, bottom: 10, left: 5, roundness: 16 }\` for non-destructive inset cropping.
  - Use \`mask: { shape: "circle" | "ellipse" | "diamond" | "hexagon" | "octagon" | "star" | "diagonal-split" | "custom-polygon" | "radial-fade" | "linear-fade", polygonPoints, featherPx }\` for geometric or soft gradient masks.
  - Use \`blendMode: "screen" | "multiply" | "overlay" | "soft-light" | "color-dodge"\` to composite light leaks, textures, or B-roll over backgrounds.
  - Use \`transform: { rotation, scaleX, scaleY, skewX, skewY }\` and \`filter: { blurPx, brightness, contrast, saturate, hueRotateDeg, grayscale, sepia, dropShadow }\` for direct styling.
  - Use \`colorGrading\` (\`preset\`, \`adjust\`, \`details.grain\`, \`details.vignette\`, \`details.halation\`, \`effects.bloom\`, \`effects.chromaticAberration\`, \`effects.scanlines\`, \`effects.pixelate\`, \`effects.dither\`, \`effects.kuwahara\`) to grade and stylize footage.
  - Use \`enter\` (\`"fade" | "scale-in" | "slide-up" | "slide-down" | "slide-left" | "slide-right" | "blur-in" | "wipe-left" | "wipe-up" | "iris-in"\`) and \`exit\` (\`"fade" | "scale-out" | "slide-down" | "slide-up" | "slide-left" | "slide-right" | "blur-out" | "wipe-right" | "iris-out"\`) for clip-level transitions.
- **Cutting to Sound**:
  - \`getAudioMap\` gives beats and silences in timeline seconds, with trims and speed changes applied. Use them directly as \`startTime\`. It adds the spoken words once \`generateTranscript\` has run on the file, which costs credits.
  - A cut feels on the beat within about 0.04s. Not every cut needs a beat: put the important ones on downbeats or strong beats.
- **J-Cuts and L-Cuts** (sound and picture change at different times):
  - Video sound cannot move apart from its picture, so split them: set \`hasAudio: false\` on the video clip and add an \`audio\` clip with the same \`src\`.
  - J-cut, sound first: start the audio clip earlier than its video by \`d\` seconds and lower its \`mediaStart\` by the same \`d\`. The file needs at least \`d\` seconds before the video's in-point.
  - L-cut, sound continues: keep \`startTime\` and \`mediaStart\` equal to the video's and make the audio clip \`d\` seconds longer, under the next shot.
  - Lips stay in sync only while \`startTime - mediaStart\` is the same for both clips. 0.3 to 1 second is typical for \`d\`; add a short \`fadeIn\` or \`fadeOut\`.
  - \`rippleShiftTimeline\` moves only clips that start at or after its time. Sound of a J-cut starts before the cut, so it stays behind: move that clip yourself.
- **Layering Over Video**:
  - Give \`<video>\` clips \`zIndex: 5\`.
  - Give 3D overlays (\`three-scene\` with \`transparentBackground: true\`) \`zIndex: 15\`.
  - Give \`motion-graphic\` lower-thirds, kinetic callouts, and HUD cards \`zIndex: 25\` with \`background: undefined\` (transparent) so the video and 3D layers show through!

## 2. Kinetic Typography & UI Cards (\`motion-graphic\`)

- **Word & Character Staggers**:
  Set \`splitBy: "words"\` or \`"chars"\` on headline \`text\` elements with \`enter: { preset: "fade-up" | "scale-pop", stagger: 0.06, duration: 0.65, ease: "power3.out" }\`.
- **Animated Metrics (\`type: "counter"\`)**:
  Use \`counter: { from: 0, to: 99.4, decimals: 1, prefix: "", suffix: "%", duration: 1.8, ease: "expo.out" }\` for data-driven callouts.
- **Frosted Glass Cards & Badges (\`type: "card"\` / \`"badge"\`)**:
  Use \`backdropBlur: 16\`, \`backgroundColor: "rgba(15, 23, 42, 0.58)"\`, \`borderColor: "rgba(255, 255, 255, 0.16)"\`, \`borderRadius: 20\` to create crisp Apple/Linear-style glass UI panels.
- **Custom Escape Hatch (\`customFragment\`)**:
  When building bespoke SVG diagrams, animated paths (\`stroke-dasharray\` / \`stroke-dashoffset\`), or custom DOM structures, provide \`customFragment: { html, css, timelineJs }\`. Inside \`timelineJs\`, attach tweens to \`tl\` at offset \`clipStart + localOffset\`.
`
