import { describe, expect, it } from "bun:test"
import {
  compileCompositionToHtml,
  validateCompiledHyperframeHtml,
} from "./index"
import {
  hfShaderNameSchema,
  hfStyleTokensSchema,
} from "@/hf-videos/libs/composition-spec"
import {
  HF_VIDEO_SKILL_NAMES,
  loadAllHfVideoSkillsSummary,
  loadHfVideoSkill,
} from "@/hf-videos/catalog/skills"
import { buildHfVideoSystemPrompt } from "@/hf-videos/features/agent-harness/agents/context/system-prompt"

describe("HyperFrames 3-Tier Hybrid Compiler & Linter", () => {
  it("compiles an empty starter composition with zero lint errors", async () => {
    const html = compileCompositionToHtml({
      projectId: "proj-empty",
      title: "Empty Starter",
      width: 1920,
      height: 1080,
      fps: 30,
      durationSeconds: 8,
      backgroundColor: "#0a0a0f",
      motionBlur: false,
      styleTokens: hfStyleTokensSchema.parse({}),
      cameraRig: { enabled: true, waypoints: [] },
      transitions: [],
      variables: [],
      variableValues: {},
      clips: [],
    })

    expect(html).toContain('id="root"')
    expect(html).toContain('data-composition-id="main"')
    expect(html).toContain("window.__timelines")
    expect(html).toContain('id="stage-camera-shake"')
    expect(html).toContain('id="hf-ambient-grain"')

    const lint = await validateCompiledHyperframeHtml(html)
    if (!lint.ok) {
      console.error("Empty starter lint findings:", lint.findings)
    }
    expect(lint.ok).toBe(true)
    expect(lint.errorCount).toBe(0)
  })

  it("compiles 2D camera rig + motion graphics + Three.js 3D scene + normal video/audio clips with zero lint errors", async () => {
    const html = compileCompositionToHtml({
      projectId: "proj-full",
      title: "Full Multi-Track Showcase",
      width: 1920,
      height: 1080,
      fps: 30,
      durationSeconds: 10,
      backgroundColor: "#0a0a0f",
      motionBlur: true,
      styleTokens: hfStyleTokensSchema.parse({
        grainOpacity: 0.05,
        vignetteIntensity: 0.25,
      }),
      cameraRig: {
        enabled: true,
        waypoints: [
          {
            id: "wp-1",
            time: 0,
            focusX: 960,
            focusY: 540,
            scale: 1,
            rotation: 0,
            dwellSeconds: 2,
            ease: "power3.inOut",
            shake: {
              intensity: 6,
              frequency: 12,
            },
          },
          {
            id: "wp-2",
            time: 3,
            focusX: 920,
            focusY: 500,
            scale: 1.1,
            rotation: -0.5,
            dwellSeconds: 2,
            ease: "expo.inOut",
          },
        ],
      },
      transitions: [],
      variables: [
        {
          id: "brand_headline",
          type: "string",
          label: "Brand Headline",
          default: "HYPERFRAMES STUDIO",
        },
      ],
      variableValues: {
        brand_headline: "HYPERFRAMES STUDIO",
      },
      clips: [
        {
          id: "clip-1",
          clipKey: "bg-video",
          name: "Background Plate Video",
          type: "video",
          startTime: 0,
          startAnchor: null,
          durationSeconds: 10,
          zIndex: 1,
          parallaxDepth: -0.5,
          trackIndex: 1,
          trackParallaxFactor: 1.2,
          spec: {
            kind: "video",
            src: "https://assets.sohizi.com/media/bg.mp4",
            mediaStart: 1.5,
            hasAudio: false,
            volume: 1,
            fadeIn: 0.5,
            fadeOut: 0.5,
            fit: "cover",
            opacity: 0.65,
            borderRadius: 0,
            speedRamp: [
              { t: 0, v: 1 },
              { t: 5, v: 1.25 },
            ],
            colorGrading: {
              adjust: {
                contrast: 0.1,
                saturation: 0.15,
              },
            },
          },
        },
        {
          id: "clip-2",
          clipKey: "soundtrack",
          name: "Electronic Bed",
          type: "audio",
          startTime: 0,
          startAnchor: null,
          durationSeconds: 10,
          zIndex: 0,
          parallaxDepth: 0,
          trackIndex: 2,
          spec: {
            kind: "audio",
            src: "https://assets.sohizi.com/media/track.mp3",
            mediaStart: 0,
            volume: 0.85,
            fadeIn: 0.4,
            fadeOut: 0.8,
          },
        },
        {
          id: "clip-3",
          clipKey: "three-hero",
          name: "Three.js Torus Knot",
          type: "three-scene",
          startTime: 0,
          startAnchor: null,
          durationSeconds: 10,
          zIndex: 10,
          parallaxDepth: 0.2,
          trackIndex: 3,
          spec: {
            kind: "three-scene",
            transparentBackground: true,
            seed: 42,
            camera: {
              fov: 45,
              keyframes: [
                {
                  time: 0,
                  position: [0, 0.5, 6],
                  lookAt: [0, 0, 0],
                  ease: "power2.inOut",
                },
                {
                  time: 5,
                  position: [1.5, 1, 4.5],
                  lookAt: [0, 0, 0],
                  ease: "power2.inOut",
                },
              ],
            },
            lights: [
              {
                type: "ambient",
                color: "#ffffff",
                intensity: 0.6,
              },
              {
                type: "directional",
                color: "#6366f1",
                intensity: 2,
                position: [4, 6, 5],
              },
            ],
            objects: [
              {
                id: "knot-1",
                geometry: "torusKnot",
                material: {
                  type: "physical",
                  color: "#6366f1",
                  emissive: "#1e1b4b",
                  emissiveIntensity: 0.4,
                  metalness: 0.7,
                  roughness: 0.25,
                  opacity: 0.95,
                },
                position: [0, 0, 0],
                rotation: [0, 0, 0],
                scale: [1, 1, 1],
                spinPerSecond: [0.3, 0.6, 0.1],
              },
            ],
          },
        },
        {
          id: "clip-4",
          clipKey: "hero-title",
          name: "Hero Title & Counter",
          type: "motion-graphic",
          startTime: 0.5,
          startAnchor: null,
          durationSeconds: 5,
          zIndex: 20,
          parallaxDepth: 1,
          trackIndex: 4,
          spec: {
            kind: "motion-graphic",
            elements: [
              {
                id: "title-el",
                type: "text",
                x: 960,
                y: 480,
                width: 1400,
                anchor: "center",
                zIndex: 2,
                text: "HYPERFRAMES MOTION",
                splitBy: "words",
                style: {
                  fontSize: 72,
                  fontWeight: 800,
                  color: "#ffffff",
                },
                enter: {
                  preset: "fade-up",
                  duration: 0.6,
                  delay: 0.1,
                  stagger: 0.08,
                  distance: 36,
                  ease: "power3.out",
                },
                idle: {
                  preset: "float",
                  amplitude: 6,
                  cycleSeconds: 2.4,
                },
                exit: {
                  preset: "fade-down",
                  startBeforeEnd: 0.45,
                  duration: 0.4,
                  ease: "power2.in",
                },
              },
              {
                id: "counter-el",
                type: "counter",
                x: 960,
                y: 680,
                anchor: "center",
                zIndex: 3,
                splitBy: "none",
                counter: {
                  from: 0,
                  to: 60,
                  decimals: 0,
                  prefix: "",
                  suffix: " FPS",
                  duration: 1.2,
                  ease: "expo.out",
                },
                style: {
                  fontSize: 42,
                  fontWeight: 700,
                  color: "#22d3ee",
                },
                enter: {
                  preset: "fade-up",
                  duration: 0.5,
                  delay: 0.2,
                  stagger: 0,
                  distance: 24,
                  ease: "power2.out",
                },
                exit: {
                  preset: "fade-down",
                  startBeforeEnd: 0.4,
                  duration: 0.35,
                  ease: "power2.in",
                },
              },
            ],
            gsapTweens: [],
          },
        },
      ],
    })

    expect(html).toContain("<video")
    expect(html).toContain("<audio")
    expect(html).toContain("three.min.js")
    expect(html).toContain("hf-seek")
    expect(html).toContain("window.__hfThreeTime")
    expect(html).toContain("#stage-camera-shake")
    expect(html).toContain("// Multi-Plane Depth Parallax")

    // GSAP would record the still-hidden clip's "hidden" as the start value,
    // so an exit that sets visibility keeps the element hidden for good.
    const exitHolds = html.match(
      /tl\.set\("#hero-title-[^;]*opacity: 0 \}, 5[^;]*;/g,
    )
    expect(exitHolds?.length).toBeGreaterThan(0)
    expect(html).not.toMatch(/tl\.set\("#hero-title-[^;]*visibility: "hidden"/)

    const lint = await validateCompiledHyperframeHtml(html)
    if (!lint.ok) {
      console.error("Full showcase lint findings:", lint.findings)
    }
    expect(lint.ok).toBe(true)
    expect(lint.errorCount).toBe(0)
  })

  it("compiles every transition with zero lint errors", async () => {
    const allShaders = hfShaderNameSchema.options
    const transitions = allShaders.map((shader, idx) => ({
      id: `tr-${shader}`,
      time: 1 + idx * 1.2,
      duration: 0.6,
      shader,
      ease: "power2.inOut",
    }))

    const html = compileCompositionToHtml({
      projectId: "proj-transitions",
      title: "All Shader Transitions",
      width: 1920,
      height: 1080,
      fps: 30,
      durationSeconds: 20,
      backgroundColor: "#09090f",
      motionBlur: false,
      styleTokens: hfStyleTokensSchema.parse({}),
      cameraRig: { enabled: true, waypoints: [] },
      transitions,
      variables: [],
      variableValues: {},
      clips: [
        {
          id: "c1",
          clipKey: "scene-1",
          name: "Scene 1",
          type: "motion-graphic",
          startTime: 0,
          startAnchor: null,
          durationSeconds: 20,
          zIndex: 10,
          parallaxDepth: 0,
          trackIndex: 1,
          spec: {
            kind: "motion-graphic",
            elements: [
              {
                id: "headline",
                type: "text",
                x: 960,
                y: 540,
                anchor: "center",
                zIndex: 2,
                text: "SHADER TRANSITION SUITE",
                splitBy: "words",
                enter: {
                  preset: "blur-in",
                  delay: 0.1,
                  duration: 0.6,
                  stagger: 0.05,
                  distance: 24,
                  ease: "power3.out",
                },
                idle: {
                  preset: "spin-slow",
                  amplitude: 4,
                  cycleSeconds: 3,
                },
                exit: {
                  preset: "blur-out",
                  startBeforeEnd: 0.5,
                  duration: 0.4,
                  ease: "power2.in",
                },
              },
            ],
          },
        },
      ],
    })

    for (let i = 0; i < allShaders.length; i++) {
      expect(html).toContain(`id="hf-transition-${i}"`)
    }
    expect(html).toContain('filter: "blur(14px)"')
    expect(html).toContain("rotation: 24")

    const lint = await validateCompiledHyperframeHtml(html)
    if (!lint.ok) {
      console.error("Transitions lint findings:", lint.findings)
    }
    expect(lint.ok).toBe(true)
    expect(lint.errorCount).toBe(0)
  })

  it("compiles image and video focal-point objectPosition, crop, mask, blendMode, filter, transform, post-processing effects, and enter/exit transitions with zero lint errors", async () => {
    const html = compileCompositionToHtml({
      projectId: "proj-media-cropping-fx",
      title: "Media Cropping, Masking & Post-FX",
      width: 1080,
      height: 1920,
      fps: 30,
      durationSeconds: 10,
      backgroundColor: "#09090f",
      motionBlur: false,
      styleTokens: hfStyleTokensSchema.parse({}),
      cameraRig: { enabled: true, waypoints: [] },
      transitions: [],
      variables: [],
      variableValues: {},
      clips: [
        {
          id: "v1",
          clipKey: "cropped-video",
          name: "Cropped & Masked Video",
          type: "video",
          startTime: 0,
          startAnchor: null,
          durationSeconds: 5,
          zIndex: 10,
          parallaxDepth: 0,
          trackIndex: 1,
          spec: {
            kind: "video",
            src: "https://assets.sohizi.com/media/broll.mp4",
            hasAudio: false,
            volume: 1,
            fit: "cover",
            objectPosition: { xPercent: 65, yPercent: 25 },
            opacity: 0.9,
            borderRadius: 24,
            crop: { top: 10, right: 5, bottom: 10, left: 5, roundness: 16 },
            blendMode: "screen",
            transform: { rotation: -2, scaleX: 1.04, scaleY: 1.04 },
            filter: {
              blurPx: 2,
              brightness: 1.1,
              contrast: 1.15,
              saturate: 1.2,
              hueRotateDeg: 15,
            },
            colorGrading: {
              preset: "warm-clean",
              intensity: 0.85,
              adjust: {
                exposure: 0.1,
                contrast: 0.15,
                whites: 0.08,
                blacks: -0.05,
                tint: 0.04,
              },
              details: {
                halation: 0.4,
              },
              effects: {
                bloom: 0.8,
                chromaticAberration: 0.35,
              },
            },
            enter: {
              preset: "iris-in",
              duration: 0.6,
              ease: "power3.out",
            },
            exit: {
              preset: "iris-out",
              duration: 0.5,
              ease: "power2.in",
            },
          },
        },
        {
          id: "i1",
          clipKey: "masked-image",
          name: "Hexagon Masked Still",
          type: "image",
          startTime: 5,
          startAnchor: null,
          durationSeconds: 5,
          zIndex: 15,
          parallaxDepth: 0,
          trackIndex: 1,
          spec: {
            kind: "image",
            src: "https://assets.sohizi.com/media/hero.jpg",
            fit: "cover",
            objectPosition: { xPercent: 50, yPercent: 35 },
            opacity: 1,
            borderRadius: 0,
            mask: {
              shape: "hexagon",
              featherPx: 32,
            },
            blendMode: "overlay",
            transform: { rotation: 3, skewX: -2 },
            filter: {
              sepia: 0.2,
              dropShadow: "0 16px 32px rgba(0,0,0,0.5)",
            },
            kenBurns: "zoom-in",
            colorGrading: {
              details: {
                vignette: 0.35,
              },
              effects: {
                scanlines: 0.4,
                pixelate: 0.25,
                dither: 0.3,
                kuwahara: 0.25,
              },
            },
            enter: {
              preset: "wipe-left",
              duration: 0.5,
              ease: "power3.out",
            },
            exit: {
              preset: "blur-out",
              duration: 0.4,
              ease: "power2.in",
            },
          },
        },
      ],
    })

    expect(html).toContain("object-position: 65% 25%;")
    expect(html).toContain("clip-path: inset(10% 5% 10% 5% round 16px);")
    expect(html).toContain(
      "clip-path: polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%);",
    )
    expect(html).toContain("mix-blend-mode: screen;")
    expect(html).toContain("mix-blend-mode: overlay;")
    expect(html).toContain("cropped-video-postfx")
    expect(html).toContain("masked-image-img-postfx")
    expect(html).toContain("masked-image-scanlines")
    expect(html).toContain("masked-image-vignette")

    const lint = await validateCompiledHyperframeHtml(html)
    if (!lint.ok) {
      console.error("Media cropping/fx lint findings:", lint.findings)
    }
    expect(lint.ok).toBe(true)
    expect(lint.errorCount).toBe(0)
  })

  it("loads all 4 HyperFrames skill markdown files and builds system prompt with pre-computed pixel landmarks", () => {
    for (const name of HF_VIDEO_SKILL_NAMES) {
      const content = loadHfVideoSkill(name)
      expect(content.length).toBeGreaterThan(200)
    }
    const summary = loadAllHfVideoSkillsSummary()
    expect(summary).toContain("HyperFrames")
    expect(summary).toContain("Three.js")

    const now = new Date()
    const prompt = buildHfVideoSystemPrompt({
      project: {
        id: "p1",
        title: "Test Short",
        status: "ready",
        thumbnailUrl: null,
        brief: { format: "Documentary", aspectRatio: "9:16" },
        fromTemplateId: null,
        userId: null,
        organizationId: "org-1",
        createdAt: now,
        updatedAt: now,
      },
      composition: {
        id: "c1",
        projectId: "p1",
        aspectRatio: "9:16",
        width: 1080,
        height: 1920,
        fps: 30,
        durationSeconds: 12,
        backgroundColor: "#09090f",
        motionBlur: false,
        styleTokens: hfStyleTokensSchema.parse({}),
        cameraRig: { enabled: true, waypoints: [] },
        transitions: [
          {
            id: "tr-1",
            time: 4,
            duration: 0.6,
            shader: "whip-pan",
            ease: "power2.inOut",
          },
        ],
        variables: [],
        variableValues: {},
        compiledHtml: "",
        lintSummary: {
          ok: true,
          errorCount: 0,
          warningCount: 0,
          infoCount: 0,
          findings: [],
        },
        currentRevision: 1,
        createdAt: now,
        updatedAt: now,
      },
      tracks: [],
      clips: [],
      conversation: null,
      messages: [],
      brief: {
        id: "d1",
        projectId: "p1",
        type: "brief",
        content: "# Project Brief\n\nOne surprising fact about space.\n",
        revision: 1,
        createdAt: now,
        updatedAt: now,
      },
    })

    expect(prompt).toContain("stage pixel coordinates")
    expect(prompt).toContain("Center: `(540, 960)`")
    expect(prompt).toContain("whip-pan@4s")
    expect(prompt).toContain("One surprising fact about space.")
  })

  it("normalizes comma-separated font families and emits hard kills for gsapTweens opacity fades at clip boundaries", async () => {
    const html = compileCompositionToHtml({
      projectId: "proj-lint-edge-cases",
      title: "Edge Case Lint Guard",
      width: 1920,
      height: 1080,
      fps: 30,
      durationSeconds: 10,
      backgroundColor: "#09090f",
      motionBlur: false,
      styleTokens: hfStyleTokensSchema.parse({
        displayFont: "Cinzel, Georgia, serif",
      }),
      cameraRig: { enabled: true, waypoints: [] },
      transitions: [],
      variables: [],
      variableValues: {},
      clips: [
        {
          id: "c1",
          clipKey: "scene-a",
          name: "Scene A",
          type: "motion-graphic",
          startTime: 0,
          startAnchor: null,
          durationSeconds: 5,
          zIndex: 10,
          parallaxDepth: 1,
          trackIndex: 1,
          spec: {
            kind: "motion-graphic",
            elements: [
              {
                id: "fire",
                type: "svg",
                x: 960,
                y: 540,
                width: 400,
                height: 200,
                anchor: "center",
                zIndex: 2,
                splitBy: "none",
                svgContent:
                  "<svg viewBox='0 0 400 200' xmlns='http://www.w3.org/2000/svg'><text x='20' y='50' font-family='Cinzel'>DRAGON</text></svg>",
              },
              {
                id: "hero-title",
                type: "text",
                x: 960,
                y: 300,
                anchor: "center",
                zIndex: 3,
                text: "THE KNIGHT",
                splitBy: "none",
                style: {
                  fontFamily: "Cinzel, Georgia, serif",
                  fontSize: 72,
                },
                enter: {
                  preset: "mask-reveal",
                  delay: 0,
                  duration: 0.5,
                  stagger: 0,
                  distance: 20,
                  ease: "power2.out",
                },
                idle: {
                  preset: "rotate-slow",
                  amplitude: 5,
                  cycleSeconds: 2,
                },
                exit: {
                  preset: "slide-out-left",
                  startBeforeEnd: 0.45,
                  duration: 0.4,
                  ease: "power2.in",
                },
              },
            ],
            gsapTweens: [
              {
                target: "fire",
                method: "to",
                start: 4.6,
                duration: 0.4,
                toVars: { opacity: 0 },
              },
            ],
          },
        },
        {
          id: "c2",
          clipKey: "scene-b",
          name: "Scene B",
          type: "motion-graphic",
          startTime: 5,
          startAnchor: null,
          durationSeconds: 5,
          zIndex: 15,
          parallaxDepth: 1,
          trackIndex: 1,
          spec: {
            kind: "motion-graphic",
            elements: [
              {
                id: "outro-title",
                type: "text",
                x: 960,
                y: 540,
                anchor: "center",
                zIndex: 2,
                text: "VICTORY",
                splitBy: "none",
              },
            ],
          },
        },
      ],
    })

    const lint = await validateCompiledHyperframeHtml(html)
    if (!lint.ok) {
      console.error("Edge case lint findings:", lint.findings)
    }
    expect(lint.ok).toBe(true)
    expect(lint.errorCount).toBe(0)
  })
})
