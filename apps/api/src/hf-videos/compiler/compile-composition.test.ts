import { describe, expect, it } from "bun:test"
import {
  compileCompositionToHtml,
  validateCompiledHyperframeHtml,
} from "./index"
import { hfStyleTokensSchema } from "../schemas"
import {
  HF_VIDEO_SKILL_NAMES,
  loadAllHfVideoSkillsSummary,
  loadHfVideoSkill,
} from "../skills"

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
      styleTokens: hfStyleTokensSchema.parse({}),
      cameraRig: {
        enabled: true,
        waypoints: [
          {
            time: 0,
            focusX: 960,
            focusY: 540,
            scale: 1,
            rotation: 0,
            dwellSeconds: 2,
            ease: "power3.inOut",
          },
          {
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
          type: "text",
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
          parallaxDepth: 0,
          trackIndex: 1,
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

    const lint = await validateCompiledHyperframeHtml(html)
    if (!lint.ok) {
      console.error("Full showcase lint findings:", lint.findings)
    }
    expect(lint.ok).toBe(true)
    expect(lint.errorCount).toBe(0)
  })

  it("loads all 4 HyperFrames skill markdown files", () => {
    for (const name of HF_VIDEO_SKILL_NAMES) {
      const content = loadHfVideoSkill(name)
      expect(content.length).toBeGreaterThan(200)
    }
    const summary = loadAllHfVideoSkillsSummary()
    expect(summary).toContain("HyperFrames")
    expect(summary).toContain("Three.js")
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
