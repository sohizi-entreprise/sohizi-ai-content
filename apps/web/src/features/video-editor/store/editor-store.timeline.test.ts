import { beforeEach, describe, expect, it, vi } from "vitest"
import { toast } from "sonner"
import { computeTrackInsertFrame } from "../timeline/timeline"
import { useVideoEditorStore } from "./editor-store"

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

const FPS = 30
const MAX_FRAME = FPS * 20 * 60

describe("timeline duration cap", () => {
  beforeEach(() => {
    useVideoEditorStore.getState().resetStore()
    useVideoEditorStore.setState({ fps: FPS })
    vi.mocked(toast.error).mockClear()
  })

  it("trims a new clip that runs past 20 minutes", () => {
    const id = useVideoEditorStore.getState().addVideoClip({
      url: "v.mp4",
      fileName: "v.mp4",
      durationInFrames: FPS * 60 * 30,
      startFrame: 0,
    })

    expect(id).toEqual(expect.any(String))
    const clip = useVideoEditorStore.getState().tracks[0].clips[0]
    expect(clip.endFrame).toBe(MAX_FRAME)
    expect(useVideoEditorStore.getState().durationInFrames).toBe(MAX_FRAME)
    expect(toast.error).toHaveBeenCalled()
  })

  it("does not place a clip that starts at the cap", () => {
    const id = useVideoEditorStore.getState().addTextClip({
      text: "late",
      durationInFrames: FPS * 5,
      startFrame: MAX_FRAME,
    })

    expect(id).toBeNull()
    expect(useVideoEditorStore.getState().tracks).toEqual([])
  })

  it("stops a move at the 20 minute mark", () => {
    const id = useVideoEditorStore.getState().addTextClip({
      text: "hi",
      durationInFrames: FPS * 10,
      startFrame: 0,
    })
    expect(id).toEqual(expect.any(String))
    vi.mocked(toast.error).mockClear()

    useVideoEditorStore.getState().moveClip(id!, FPS * 60 * 30)
    const clip = useVideoEditorStore.getState().tracks[0].clips[0]
    expect(clip.startFrame).toBe(MAX_FRAME - FPS * 10)
    expect(clip.endFrame).toBe(MAX_FRAME)
  })

  it("stops a resize at the 20 minute mark", () => {
    const id = useVideoEditorStore.getState().addTextClip({
      text: "hi",
      durationInFrames: FPS * 10,
      startFrame: 0,
    })
    expect(id).toEqual(expect.any(String))

    useVideoEditorStore.getState().resizeClip(id!, "right", FPS * 60 * 25)
    const clip = useVideoEditorStore.getState().tracks[0].clips[0]
    expect(clip.endFrame).toBe(MAX_FRAME)
  })

  it("trims an opened composition that is already longer than 20 minutes", () => {
    useVideoEditorStore.getState().hydrate({
      compositionId: "c",
      fileNodeId: "f",
      projectId: "p",
      fps: FPS,
      durationInFrames: FPS * 60 * 30,
      aspectRatio: "16:9",
      width: 1920,
      height: 1080,
      tracks: [
        {
          id: "t",
          type: "video",
          name: "Video",
          muted: false,
          hidden: false,
          clips: [
            {
              id: "clip",
              trackId: "t",
              type: "video",
              startFrame: 0,
              endFrame: FPS * 60 * 30,
              sourceStartFrame: 0,
              sourceDurationInFrames: FPS * 60 * 30,
              url: "v.mp4",
              fileName: "v.mp4",
              volume: 1,
              opacity: 1,
              speed: 1,
              borderRadius: 0,
              xRatio: 0.5,
              yRatio: 0.5,
              widthRatio: 1,
              heightRatio: 1,
            },
          ],
        },
      ],
    })

    const state = useVideoEditorStore.getState()
    expect(state.durationInFrames).toBe(MAX_FRAME)
    expect(state.tracks[0].clips[0].endFrame).toBe(MAX_FRAME)
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("matches durationInFrames to the max clip endFrame without trailing padding", () => {
    const store = useVideoEditorStore.getState()
    store.addVideoClip({
      url: "v.mp4",
      fileName: "v.mp4",
      durationInFrames: 1200,
      startFrame: 0,
    })

    expect(useVideoEditorStore.getState().durationInFrames).toBe(1200)

    // Hydrating a composition whose stored durationInFrames exceeds its max clip endFrame clamps to maxEnd
    store.hydrate({
      compositionId: "c",
      fileNodeId: "f",
      projectId: "p",
      fps: FPS,
      durationInFrames: 1260,
      aspectRatio: "16:9",
      width: 1920,
      height: 1080,
      tracks: [
        {
          id: "t",
          type: "video",
          name: "Video",
          muted: false,
          hidden: false,
          clips: [
            {
              id: "clip",
              trackId: "t",
              type: "video",
              startFrame: 0,
              endFrame: 1200,
              sourceStartFrame: 0,
              sourceDurationInFrames: 1200,
              url: "v.mp4",
              fileName: "v.mp4",
              volume: 1,
              opacity: 1,
              speed: 1,
              borderRadius: 0,
              blur: 0,
              brightness: 100,
              fit: "contain",
              fadeInFrames: 0,
              fadeOutFrames: 0,
              animationIn: "none",
              animationOut: "none",
              xRatio: 0.5,
              yRatio: 0.5,
              widthRatio: 1,
              heightRatio: 1,
            },
          ],
        },
      ],
    })

    expect(useVideoEditorStore.getState().durationInFrames).toBe(1200)
  })
})

describe("applyServerChange", () => {
  beforeEach(() => {
    useVideoEditorStore.getState().resetStore()
    useVideoEditorStore.getState().hydrate({
      compositionId: "comp-1",
      fileNodeId: "file-1",
      projectId: "proj-1",
      fps: FPS,
      durationInFrames: 900,
      aspectRatio: "16:9",
      width: 1920,
      height: 1080,
      tracks: [],
    })
  })

  it("applies composition updates and increments serverSyncVersion", () => {
    const initialVersion = useVideoEditorStore.getState().serverSyncVersion

    useVideoEditorStore.getState().applyServerChange({
      type: "update_composition",
      composition: {
        id: "comp-1",
        projectId: "proj-1",
        fileNodeId: "file-1",
        fps: 60,
        durationInFrames: 1200,
        aspectRatio: "9:16",
        width: 1080,
        height: 1920,
        version: 2,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    })

    const state = useVideoEditorStore.getState()
    expect(state.fps).toBe(60)
    expect(state.durationInFrames).toBe(1200)
    expect(state.aspectRatio).toBe("9:16")
    expect(state.width).toBe(1080)
    expect(state.height).toBe(1920)
    expect(state.serverSyncVersion).toBe(initialVersion + 1)
  })

  it("ignores changes for a different composition", () => {
    const initialVersion = useVideoEditorStore.getState().serverSyncVersion

    useVideoEditorStore.getState().applyServerChange({
      type: "add_track",
      name: "Other Track",
      track: {
        id: "track-other",
        compositionId: "comp-other",
        type: "video",
        position: 0,
        muted: false,
        hidden: false,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    })

    const state = useVideoEditorStore.getState()
    expect(state.tracks).toHaveLength(0)
    expect(state.serverSyncVersion).toBe(initialVersion)
  })

  it("adds, updates, and removes tracks and clips from server payloads", () => {
    const store = useVideoEditorStore.getState()

    store.applyServerChange({
      type: "add_track",
      name: "Main Text",
      track: {
        id: "track-1",
        compositionId: "comp-1",
        type: "text",
        position: 0,
        muted: false,
        hidden: false,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    })

    expect(useVideoEditorStore.getState().tracks).toEqual([
      {
        id: "track-1",
        type: "text",
        name: "Main Text",
        muted: false,
        hidden: false,
        clips: [],
      },
    ])

    store.applyServerChange({
      type: "add_clip",
      clip: {
        id: "clip-1",
        trackId: "track-1",
        compositionId: "comp-1",
        type: "text",
        startFrame: 0,
        endFrame: 150,
        sourceStartFrame: 0,
        sourceDurationInFrames: 150,
        properties: {
          text: "Hello world",
          fontSize: 72,
          color: "#ff0000",
          fontFamily: "Inter",
          fontWeight: "bold",
          align: "center",
          opacity: 1,
          xRatio: 0.5,
          yRatio: 0.5,
          widthRatio: 0.8,
          heightRatio: 0.2,
        },
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    })

    expect(useVideoEditorStore.getState().tracks[0].clips).toHaveLength(1)
    expect(useVideoEditorStore.getState().tracks[0].clips[0]).toMatchObject({
      id: "clip-1",
      type: "text",
      text: "Hello world",
      fontSize: 72,
      startFrame: 0,
      endFrame: 150,
    })

    store.applyServerChange({
      type: "update_clip",
      clip: {
        id: "clip-1",
        trackId: "track-1",
        compositionId: "comp-1",
        type: "text",
        startFrame: 30,
        endFrame: 180,
        sourceStartFrame: 0,
        sourceDurationInFrames: 150,
        properties: {
          text: "Updated text",
          fontSize: 72,
          color: "#ff0000",
          fontFamily: "Inter",
          fontWeight: "bold",
          align: "center",
          opacity: 1,
          xRatio: 0.5,
          yRatio: 0.5,
          widthRatio: 0.8,
          heightRatio: 0.2,
        },
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    })

    expect(useVideoEditorStore.getState().tracks[0].clips[0]).toMatchObject({
      id: "clip-1",
      text: "Updated text",
      startFrame: 30,
      endFrame: 180,
    })

    store.applyServerChange({
      type: "remove_clip",
      clipId: "clip-1",
    })

    // Track remains intact even when its last clip is removed by server change
    expect(useVideoEditorStore.getState().tracks).toHaveLength(1)
    expect(useVideoEditorStore.getState().tracks[0].clips).toHaveLength(0)

    store.applyServerChange({
      type: "update_track",
      name: "Renamed Text",
      track: {
        id: "track-1",
        compositionId: "comp-1",
        type: "text",
        position: 0,
        muted: true,
        hidden: true,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    })

    expect(useVideoEditorStore.getState().tracks[0]).toMatchObject({
      id: "track-1",
      name: "Renamed Text",
      muted: true,
      hidden: true,
    })

    store.applyServerChange({
      type: "remove_track",
      trackId: "track-1",
    })

    expect(useVideoEditorStore.getState().tracks).toHaveLength(0)
  })
})

describe("same-track non-overlap constraints", () => {
  beforeEach(() => {
    useVideoEditorStore.getState().resetStore()
    useVideoEditorStore.setState({ fps: FPS })
    vi.mocked(toast.error).mockClear()
  })

  it("prevents resizing a clip right past the next sibling clip on the same track", () => {
    const store = useVideoEditorStore.getState()
    const firstId = store.addTextClip({
      text: "First",
      startFrame: 0,
      durationInFrames: 90,
    })
    const trackId = useVideoEditorStore.getState().tracks[0].id
    const secondId = store.addTextClip({
      trackId,
      text: "Second",
      startFrame: 120,
      durationInFrames: 90,
    })

    expect(firstId).toBeTruthy()
    expect(secondId).toBeTruthy()

    useVideoEditorStore.getState().resizeClip(firstId!, "right", 180)
    const clips = useVideoEditorStore.getState().tracks[0].clips
    const first = clips.find((c) => c.id === firstId)!
    const second = clips.find((c) => c.id === secondId)!

    expect(first.endFrame).toBe(120)
    expect(second.startFrame).toBe(120)
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("prevents resizing a clip left into the previous sibling clip on the same track", () => {
    const store = useVideoEditorStore.getState()
    const firstId = store.addVideoClip({
      url: "a.mp4",
      fileName: "a.mp4",
      startFrame: 0,
      durationInFrames: 100,
    })
    const trackId = useVideoEditorStore.getState().tracks[0].id
    const secondId = store.addVideoClip({
      trackId,
      url: "b.mp4",
      fileName: "b.mp4",
      startFrame: 150,
      durationInFrames: 100,
    })

    expect(firstId).toBeTruthy()
    expect(secondId).toBeTruthy()

    useVideoEditorStore.getState().resizeClip(secondId!, "left", 50)
    const clips = useVideoEditorStore.getState().tracks[0].clips
    const second = clips.find((c) => c.id === secondId)!

    expect(second.startFrame).toBe(100)
    expect(second.endFrame).toBe(250)
  })

  it("keeps clips in their current positions when a horizontal move overlaps a sibling without an insert target", () => {
    const store = useVideoEditorStore.getState()
    const firstId = store.addTextClip({
      text: "First",
      startFrame: 0,
      durationInFrames: 100,
    })
    const trackId = useVideoEditorStore.getState().tracks[0].id
    const secondId = store.addTextClip({
      trackId,
      text: "Second",
      startFrame: 150,
      durationInFrames: 100,
    })

    // Nudging first clip right by +70 frames (to 70..170) overlaps [150, 250) -> stays at [0, 100)
    useVideoEditorStore.getState().moveClip(firstId!, 70)
    let clips = useVideoEditorStore.getState().tracks[0].clips
    let first = clips.find((c) => c.id === firstId)!
    expect(first.startFrame).toBe(0)
    expect(first.endFrame).toBe(100)

    // Dragging first clip far past the second clip (delta +260 -> requested 260) lands cleanly after second clip at 260..360
    useVideoEditorStore.getState().moveClip(firstId!, 260)
    clips = useVideoEditorStore.getState().tracks[0].clips
    first = clips.find((c) => c.id === firstId)!
    const second = clips.find((c) => c.id === secondId)!
    expect(first.startFrame).toBeGreaterThanOrEqual(second.endFrame)
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("places newly added or cross-track moved clips into non-overlapping slots", () => {
    const store = useVideoEditorStore.getState()
    const firstId = store.addTextClip({
      text: "Existing",
      startFrame: 0,
      durationInFrames: 100,
    })
    const trackId = useVideoEditorStore.getState().tracks[0].id

    // Adding a clip at startFrame 40 on the same track should not overlap [0, 100)
    const overlappingAddId = store.addTextClip({
      trackId,
      text: "Added on top",
      startFrame: 40,
      durationInFrames: 60,
    })
    expect(overlappingAddId).toBeTruthy()

    const clips = useVideoEditorStore.getState().tracks[0].clips
    const first = clips.find((c) => c.id === firstId)!
    const added = clips.find((c) => c.id === overlappingAddId)!
    expect(added.startFrame).toBeGreaterThanOrEqual(first.endFrame)
  })
})

describe("ripple insert on the same track", () => {
  function seedThreeClips() {
    const store = useVideoEditorStore.getState()
    const aId = store.addVideoClip({
      url: "a.mp4",
      fileName: "a.mp4",
      startFrame: 0,
      durationInFrames: 100,
    })
    const trackId = useVideoEditorStore.getState().tracks[0].id
    const bId = store.addVideoClip({
      trackId,
      url: "b.mp4",
      fileName: "b.mp4",
      startFrame: 100,
      durationInFrames: 100,
    })
    const cId = store.addVideoClip({
      trackId,
      url: "c.mp4",
      fileName: "c.mp4",
      startFrame: 200,
      durationInFrames: 100,
    })
    return { trackId, aId: aId!, bId: bId!, cId: cId! }
  }

  function range(id: string) {
    const clip = useVideoEditorStore
      .getState()
      .tracks[0].clips.find((c) => c.id === id)!
    return [clip.startFrame, clip.endFrame]
  }

  beforeEach(() => {
    useVideoEditorStore.getState().resetStore()
    useVideoEditorStore.setState({ fps: FPS })
    vi.mocked(toast.error).mockClear()
  })

  it("inserts between two clips and shifts the right-hand clips", () => {
    const { trackId, aId, bId, cId } = seedThreeClips()

    const newId = useVideoEditorStore.getState().addVideoClip({
      trackId,
      url: "n.mp4",
      fileName: "n.mp4",
      startFrame: 100,
      durationInFrames: 40,
      ripple: true,
    })

    expect(range(aId)).toEqual([0, 100])
    expect(range(newId!)).toEqual([100, 140])
    expect(range(bId)).toEqual([140, 240])
    expect(range(cId)).toEqual([240, 340])
  })

  it("inserts before a clip when dropped on its first half", () => {
    const { trackId, aId, bId, cId } = seedThreeClips()

    const newId = useVideoEditorStore.getState().addVideoClip({
      trackId,
      url: "n.mp4",
      fileName: "n.mp4",
      startFrame: 130,
      durationInFrames: 40,
      ripple: true,
    })

    expect(range(aId)).toEqual([0, 100])
    expect(range(newId!)).toEqual([100, 140])
    expect(range(bId)).toEqual([140, 240])
    expect(range(cId)).toEqual([240, 340])
  })

  it("inserts after a clip when dropped on its second half", () => {
    const { trackId, aId, bId, cId } = seedThreeClips()

    const newId = useVideoEditorStore.getState().addVideoClip({
      trackId,
      url: "n.mp4",
      fileName: "n.mp4",
      startFrame: 170,
      durationInFrames: 40,
      ripple: true,
    })

    expect(range(aId)).toEqual([0, 100])
    expect(range(bId)).toEqual([100, 200])
    expect(range(newId!)).toEqual([200, 240])
    expect(range(cId)).toEqual([240, 340])
  })

  it("moves a clip from another track in front of a clip and shifts the rest", () => {
    const { aId, bId, cId } = seedThreeClips()
    const store = useVideoEditorStore.getState()
    const otherTrackId = store.insertTrackAt("video", 1)
    const movedId = store.addVideoClip({
      trackId: otherTrackId,
      url: "m.mp4",
      fileName: "m.mp4",
      startFrame: 0,
      durationInFrames: 50,
    })

    const ok = useVideoEditorStore
      .getState()
      .moveClipToTrack(
        movedId!,
        useVideoEditorStore.getState().tracks[0].id,
        100,
      )

    expect(ok).toBe(true)
    expect(range(aId)).toEqual([0, 100])
    expect(range(movedId!)).toEqual([100, 150])
    expect(range(bId)).toEqual([150, 250])
    expect(range(cId)).toEqual([250, 350])
  })

  it("reorders a clip in front of an earlier clip on the same track via insertClipOnTrack", () => {
    const { trackId, aId, bId, cId } = seedThreeClips()

    const ok = useVideoEditorStore.getState().insertClipOnTrack(bId, trackId, 0)

    expect(ok).toBe(true)
    expect(range(bId)).toEqual([0, 100])
    expect(range(aId)).toEqual([100, 200])
    expect(range(cId)).toEqual([200, 300])
  })

  it("inserts a clip after a later clip on the same track via insertClipOnTrack and shifts following clips right", () => {
    const { trackId, aId, bId, cId } = seedThreeClips()

    const ok = useVideoEditorStore
      .getState()
      .insertClipOnTrack(aId, trackId, 200)

    expect(ok).toBe(true)
    expect(range(bId)).toEqual([100, 200])
    expect(range(aId)).toEqual([200, 300])
    expect(range(cId)).toEqual([300, 400])
  })

  it("shows the insert indicator only when reaching the far end of an overlapped clip", () => {
    const track = {
      id: "track-1",
      clips: [
        { id: "a", startFrame: 0, endFrame: 100 },
        { id: "b", startFrame: 100, endFrame: 200 },
      ],
    }

    // Dragging B [100..200) left over A [0..100): mid-clip (startFrame 60) -> null
    expect(
      computeTrackInsertFrame(track, 60, 160, {
        id: "b",
        trackId: "track-1",
        startFrame: 100,
        endFrame: 200,
      }),
    ).toBeNull()

    // Reaching A's left end (startFrame 20) -> insert at A.startFrame (0)
    expect(
      computeTrackInsertFrame(track, 20, 120, {
        id: "b",
        trackId: "track-1",
        startFrame: 100,
        endFrame: 200,
      }),
    ).toBe(0)

    // Dragging A [0..100) right over B [100..200): mid-clip (endFrame 140) -> null
    expect(
      computeTrackInsertFrame(track, 40, 140, {
        id: "a",
        trackId: "track-1",
        startFrame: 0,
        endFrame: 100,
      }),
    ).toBeNull()

    // Reaching B's right end (endFrame 180) -> insert at B.endFrame (200)
    expect(
      computeTrackInsertFrame(track, 80, 180, {
        id: "a",
        trackId: "track-1",
        startFrame: 0,
        endFrame: 100,
      }),
    ).toBe(200)
  })
})

describe("duplicateClip", () => {
  beforeEach(() => {
    useVideoEditorStore.getState().resetStore()
    useVideoEditorStore.setState({ fps: FPS })
    vi.mocked(toast.error).mockClear()
  })

  it("places a duplicate immediately after the source clip, shifts later clips right, and selects the duplicate", () => {
    const store = useVideoEditorStore.getState()
    const firstId = store.addVideoClip({
      url: "a.mp4",
      fileName: "a.mp4",
      startFrame: 0,
      durationInFrames: 100,
    })!
    const trackId = useVideoEditorStore.getState().tracks[0].id
    const secondId = store.addVideoClip({
      trackId,
      url: "b.mp4",
      fileName: "b.mp4",
      startFrame: 100,
      durationInFrames: 80,
    })!

    const dupId = useVideoEditorStore.getState().duplicateClip(firstId)
    expect(dupId).toEqual(expect.any(String))
    expect(dupId).not.toBe(firstId)

    const state = useVideoEditorStore.getState()
    expect(state.selection.clipIds).toEqual([dupId])

    const clips = state.tracks[0].clips
    const first = clips.find((c) => c.id === firstId)!
    const dup = clips.find((c) => c.id === dupId)!
    const second = clips.find((c) => c.id === secondId)!

    expect([first.startFrame, first.endFrame]).toEqual([0, 100])
    expect([dup.startFrame, dup.endFrame]).toEqual([100, 200])
    expect([second.startFrame, second.endFrame]).toEqual([200, 280])
  })

  it("rejects duplicating when the clip ends at the 20-minute cap", () => {
    const store = useVideoEditorStore.getState()
    const id = store.addTextClip({
      text: "end",
      startFrame: MAX_FRAME - 60,
      durationInFrames: 60,
    })!
    vi.mocked(toast.error).mockClear()

    const dupId = useVideoEditorStore.getState().duplicateClip(id)
    expect(dupId).toBeNull()
    expect(toast.error).toHaveBeenCalled()
  })
})

describe("magnet (auto-close gaps on track)", () => {
  beforeEach(() => {
    useVideoEditorStore.getState().resetStore()
    useVideoEditorStore.setState({ fps: FPS })
    vi.mocked(toast.error).mockClear()
  })

  it("closes gaps between clips when magnet is enabled while keeping the first clip's leading startFrame", () => {
    const store = useVideoEditorStore.getState()
    const aId = store.addVideoClip({
      url: "a.mp4",
      fileName: "a.mp4",
      startFrame: 30,
      durationInFrames: 60,
    })!
    const trackId = useVideoEditorStore.getState().tracks[0].id
    const bId = store.addVideoClip({
      trackId,
      url: "b.mp4",
      fileName: "b.mp4",
      startFrame: 150,
      durationInFrames: 45,
    })!
    const cId = store.addVideoClip({
      trackId,
      url: "c.mp4",
      fileName: "c.mp4",
      startFrame: 260,
      durationInFrames: 30,
    })!

    useVideoEditorStore.getState().setMagnetEnabled(true)

    const clips = useVideoEditorStore.getState().tracks[0].clips
    const a = clips.find((clip) => clip.id === aId)!
    const b = clips.find((clip) => clip.id === bId)!
    const c = clips.find((clip) => clip.id === cId)!

    expect([a.startFrame, a.endFrame]).toEqual([30, 90])
    expect([b.startFrame, b.endFrame]).toEqual([90, 135])
    expect([c.startFrame, c.endFrame]).toEqual([135, 165])
  })

  it("pulls right-hand clips left when a middle clip is deleted or resized shorter with magnet on", () => {
    const store = useVideoEditorStore.getState()
    store.setMagnetEnabled(true)
    const aId = store.addVideoClip({
      url: "a.mp4",
      fileName: "a.mp4",
      startFrame: 0,
      durationInFrames: 100,
    })!
    const trackId = useVideoEditorStore.getState().tracks[0].id
    const bId = store.addVideoClip({
      trackId,
      url: "b.mp4",
      fileName: "b.mp4",
      startFrame: 100,
      durationInFrames: 100,
    })!
    const cId = store.addVideoClip({
      trackId,
      url: "c.mp4",
      fileName: "c.mp4",
      startFrame: 200,
      durationInFrames: 100,
    })!

    // Resize first clip shorter -> B and C pull left
    useVideoEditorStore.getState().resizeClip(aId, "right", 60)
    let clips = useVideoEditorStore.getState().tracks[0].clips
    expect(clips.find((c) => c.id === bId)!.startFrame).toBe(60)
    expect(clips.find((c) => c.id === cId)!.startFrame).toBe(160)

    // Delete middle clip B -> C pulls left to 60
    useVideoEditorStore.getState().deleteClip(bId)
    clips = useVideoEditorStore.getState().tracks[0].clips
    const c = clips.find((clip) => clip.id === cId)!
    expect([c.startFrame, c.endFrame]).toEqual([60, 160])
  })

  it("closes the gap on the source track when a clip is moved to another track with magnet on", () => {
    const store = useVideoEditorStore.getState()
    store.setMagnetEnabled(true)
    const aId = store.addVideoClip({
      url: "a.mp4",
      fileName: "a.mp4",
      startFrame: 0,
      durationInFrames: 100,
    })!
    const sourceTrackId = useVideoEditorStore.getState().tracks[0].id
    const bId = store.addVideoClip({
      trackId: sourceTrackId,
      url: "b.mp4",
      fileName: "b.mp4",
      startFrame: 100,
      durationInFrames: 80,
    })!
    const cId = store.addVideoClip({
      trackId: sourceTrackId,
      url: "c.mp4",
      fileName: "c.mp4",
      startFrame: 180,
      durationInFrames: 60,
    })!
    const targetTrackId = store.insertTrackAt("video", 1)

    useVideoEditorStore.getState().moveClipToTrack(bId, targetTrackId, 0)

    const sourceTrack = useVideoEditorStore
      .getState()
      .tracks.find((t) => t.id === sourceTrackId)!
    const a = sourceTrack.clips.find((clip) => clip.id === aId)!
    const c = sourceTrack.clips.find((clip) => clip.id === cId)!
    expect([a.startFrame, a.endFrame]).toEqual([0, 100])
    expect([c.startFrame, c.endFrame]).toEqual([100, 160])
  })

  it("leaves caption tracks untouched when magnet is enabled", () => {
    useVideoEditorStore.getState().hydrate({
      compositionId: "comp-1",
      fileNodeId: "file-1",
      projectId: "proj-1",
      fps: FPS,
      durationInFrames: 300,
      aspectRatio: "16:9",
      width: 1920,
      height: 1080,
      magnet: true,
      tracks: [
        {
          id: "cap-track",
          type: "caption",
          name: "Caption 1",
          muted: false,
          hidden: false,
          clips: [
            {
              id: "cap-1",
              trackId: "cap-track",
              type: "caption",
              startFrame: 10,
              endFrame: 50,
              sourceStartFrame: 0,
              sourceDurationInFrames: 40,
              captions: { text: "Hello", words: [] },
              properties: {
                fontSize: 48,
                color: "#fff",
                fontFamily: "Inter",
                fontWeight: "bold",
                align: "center",
                opacity: 1,
                xRatio: 0.5,
                yRatio: 0.85,
                widthRatio: 0.7,
                heightRatio: 0.18,
              },
            },
            {
              id: "cap-2",
              trackId: "cap-track",
              type: "caption",
              startFrame: 120,
              endFrame: 180,
              sourceStartFrame: 0,
              sourceDurationInFrames: 60,
              captions: { text: "World", words: [] },
              properties: {
                fontSize: 48,
                color: "#fff",
                fontFamily: "Inter",
                fontWeight: "bold",
                align: "center",
                opacity: 1,
                xRatio: 0.5,
                yRatio: 0.85,
                widthRatio: 0.7,
                heightRatio: 0.18,
              },
            },
          ],
        },
      ],
    })

    const clips = useVideoEditorStore.getState().tracks[0].clips
    expect([clips[0].startFrame, clips[0].endFrame]).toEqual([10, 50])
    expect([clips[1].startFrame, clips[1].endFrame]).toEqual([120, 180])
  })
})
