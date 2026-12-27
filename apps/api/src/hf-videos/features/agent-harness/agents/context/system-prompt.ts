import { renderPrompt } from "@/hf-videos/catalog/prompts"
import { loadAllHfVideoSkillsSummary } from "@/hf-videos/catalog/skills"
import type { HfProjectBundle } from "@/hf-videos/features/projects/model"

export function buildHfVideoSystemPrompt(bundle: HfProjectBundle): string {
  const { project, composition, tracks, clips, brief } = bundle
  const w = composition.width
  const h = composition.height
  const briefContent = brief?.content.trim() ?? ""
  return renderPrompt("system", {
    WIDTH: String(w),
    HEIGHT: String(h),
    TITLE: project.title,
    ASPECT_RATIO: composition.aspectRatio,
    FPS: String(composition.fps),
    CENTER_X: String(Math.round(w / 2)),
    CENTER_Y: String(Math.round(h / 2)),
    SAFE_MIN_X: String(Math.round(w * 0.08)),
    SAFE_MAX_X: String(Math.round(w * 0.92)),
    SAFE_MIN_Y: String(Math.round(h * 0.1)),
    SAFE_MAX_Y: String(Math.round(h * 0.9)),
    LEFT_COL_X: String(Math.round(w * 0.28)),
    RIGHT_COL_X: String(Math.round(w * 0.72)),
    TOP_THIRD_Y: String(Math.round(h * 0.32)),
    BOTTOM_THIRD_Y: String(Math.round(h * 0.68)),
    LOWER_THIRD_Y: String(Math.round(h * 0.82)),
    MAX_CONTENT_WIDTH: String(Math.round(w * 0.8)),
    DURATION_SECONDS: String(composition.durationSeconds),
    BACKGROUND_COLOR: composition.backgroundColor,
    CAMERA_WAYPOINT_COUNT: String(
      composition.cameraRig?.waypoints?.length ?? 0,
    ),
    TRANSITION_COUNT: String(composition.transitions?.length ?? 0),
    TRANSITIONS:
      !composition.transitions || composition.transitions.length === 0
        ? "None"
        : composition.transitions
            .map(
              (transition) =>
                `${transition.shader}@${transition.time}s (${transition.duration}s)`,
            )
            .join(", "),
    TRACK_COUNT: String(tracks.length),
    TRACKS: tracks
      .map(
        (track) =>
          `${track.name} (idx=${track.trackIndex}, parallax=${track.parallaxFactor})`,
      )
      .join(", "),
    CLIP_COUNT: String(clips.length),
    CLIPS:
      clips.length === 0
        ? "No clips on the timeline yet."
        : clips
            .map(
              (clip) =>
                `- [${clip.clipKey}] "${clip.name}" (${clip.type}) | start=${clip.startTime}s, dur=${clip.durationSeconds}s, z=${clip.zIndex}, parallax=${clip.parallaxDepth}${clip.startAnchor ? `, anchor="${clip.startAnchor}"` : ""}`,
            )
            .join("\n"),
    PROJECT_BRIEF_SECTION: briefContent
      ? renderPrompt("project-brief-section", { BRIEF_CONTENT: briefContent })
      : "",
    SKILLS_SUMMARY: loadAllHfVideoSkillsSummary(),
  })
}
