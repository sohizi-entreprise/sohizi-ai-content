import { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import {
  HF_VIDEO_SKILL_NAMES,
  loadHfVideoSkill,
  type HfVideoSkillName,
} from "@/hf-videos/skills"
import {
  hfAspectRatioSchema,
  hfCamera2DRigSchema,
  hfCompositionVariableSchema,
  hfShaderTransitionSchema,
  hfStyleTokensSchema,
  upsertHfClipInputSchema,
  type HfToolCallRecord,
} from "@/hf-videos/schemas"
import {
  deleteClipsService,
  getProjectBundle,
  recompileAndValidateProject,
  updateProjectSettingsService,
  upsertClipsService,
} from "@/hf-videos/service"

export type HfVideoAgentContext = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
}

export function buildHfVideoRuntimeTools(
  projectId: string,
  recordedToolCalls: HfToolCallRecord[],
): BaseTool<z.ZodType, HfVideoAgentContext>[] {
  const loadSkillTool = buildBaseTool({
    name: "loadSkill",
    description:
      "Load a specialized HyperFrames skill guide (best practices, camera choreography, Three.js 3D scenes, or motion graphics & video media) before designing complex scenes.",
    inputSchema: z.object({
      skillName: z.enum(HF_VIDEO_SKILL_NAMES),
    }),
    classifyAction: () => ({ category: "read" }),
    execute: async ({ skillName }, { toolCallId }) => {
      const content = loadHfVideoSkill(skillName as HfVideoSkillName)
      recordedToolCalls.push({
        toolCallId: toolCallId || `skill-${Date.now()}`,
        toolName: "loadSkill",
        args: { skillName },
        resultSummary: `Loaded skill: ${skillName}`,
        ok: true,
      })
      return {
        success: true,
        output: JSON.stringify({ skillName, content }),
      }
    },
  })

  const getProjectStateTool = buildBaseTool({
    name: "getProjectState",
    description:
      "Inspect the current project settings, global 2D camera rig, tracks, timeline clips, and HyperFrames linter status.",
    inputSchema: z.object({}),
    classifyAction: () => ({ category: "read" }),
    execute: async (_input, { toolCallId }) => {
      const bundle = await getProjectBundle(projectId)
      if (!bundle) {
        return {
          success: false,
          output: `Project ${projectId} not found`,
        }
      }
      const summary = {
        project: {
          id: bundle.project.id,
          title: bundle.project.title,
          aspectRatio: bundle.project.aspectRatio,
          width: bundle.project.width,
          height: bundle.project.height,
          fps: bundle.project.fps,
          durationSeconds: bundle.project.durationSeconds,
          backgroundColor: bundle.project.backgroundColor,
          motionBlur: bundle.project.motionBlur,
          styleTokens: bundle.project.styleTokens,
          cameraRig: bundle.project.cameraRig,
          transitions: bundle.project.transitions,
          variables: bundle.project.variables,
          lintSummary: bundle.project.lintSummary,
        },
        clips: bundle.clips.map((c) => ({
          clipKey: c.clipKey,
          name: c.name,
          type: c.type,
          startTime: c.startTime,
          startAnchor: c.startAnchor,
          durationSeconds: c.durationSeconds,
          zIndex: c.zIndex,
          spec: c.spec,
        })),
      }
      recordedToolCalls.push({
        toolCallId: toolCallId || `state-${Date.now()}`,
        toolName: "getProjectState",
        args: {},
        resultSummary: `Read project (${bundle.clips.length} clips, ${bundle.project.durationSeconds}s)`,
        ok: true,
      })
      return {
        success: true,
        output: JSON.stringify(summary),
      }
    },
  })

  const updateProjectSettingsTool = buildBaseTool({
    name: "updateProjectSettings",
    description:
      "Update project duration, aspect ratio, background color, style tokens (fonts/colors), dynamic variables, scene-to-scene transitions, and the global 2D stage camera rig (dwell-and-sweep waypoints).",
    inputSchema: z.object({
      title: z.string().optional(),
      aspectRatio: hfAspectRatioSchema.optional(),
      durationSeconds: z.number().min(1).max(300).optional(),
      backgroundColor: z.string().optional(),
      motionBlur: z.boolean().optional(),
      styleTokens: hfStyleTokensSchema.partial().optional(),
      cameraRig: hfCamera2DRigSchema.optional(),
      transitions: z.array(hfShaderTransitionSchema).optional(),
      variables: z.array(hfCompositionVariableSchema).optional(),
    }),
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) => {
      const { bundle, lintSummary } = await updateProjectSettingsService(
        projectId,
        input,
      )
      recordedToolCalls.push({
        toolCallId: toolCallId || `settings-${Date.now()}`,
        toolName: "updateProjectSettings",
        args: input as Record<string, unknown>,
        resultSummary: `Updated settings (${bundle.project.width}x${bundle.project.height}, ${bundle.project.durationSeconds}s, lint ok=${lintSummary.ok})`,
        ok: lintSummary.ok,
      })
      return {
        success: true,
        output: JSON.stringify({
          status: "updated",
          durationSeconds: bundle.project.durationSeconds,
          width: bundle.project.width,
          height: bundle.project.height,
          lintSummary,
        }),
      }
    },
  })

  const upsertClipsTool = buildBaseTool({
    name: "upsertClips",
    description:
      "Create or update one or more timeline clips (motion-graphic, three-scene for Three.js 3D, video, audio, or image). Automatically compiles the deterministic HyperFrames index.html and validates it with @hyperframes/core/lint.",
    inputSchema: z.object({
      clips: z.array(upsertHfClipInputSchema).min(1),
    }),
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async ({ clips }, { toolCallId }) => {
      const { bundle, lintSummary } = await upsertClipsService(projectId, clips)
      recordedToolCalls.push({
        toolCallId: toolCallId || `upsert-${Date.now()}`,
        toolName: "upsertClips",
        args: {
          clipKeys: clips.map((c) => c.clipKey),
          count: clips.length,
        },
        resultSummary: `Upserted ${clips.length} clip(s): ${clips.map((c) => c.clipKey).join(", ")} (lint errors: ${lintSummary.errorCount})`,
        ok: lintSummary.ok,
      })
      return {
        success: true,
        output: JSON.stringify({
          status: "compiled",
          upsertedClipKeys: clips.map((c) => c.clipKey),
          totalClips: bundle.clips.length,
          durationSeconds: bundle.project.durationSeconds,
          lintSummary,
        }),
      }
    },
  })

  const deleteClipsTool = buildBaseTool({
    name: "deleteClips",
    description:
      "Delete one or more clips from the timeline by their clipKey and recompile the HyperFrames composition.",
    inputSchema: z.object({
      clipKeys: z.array(z.string().min(1)).min(1),
    }),
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async ({ clipKeys }, { toolCallId }) => {
      const { deletedCount, bundle, lintSummary } = await deleteClipsService(
        projectId,
        clipKeys,
      )
      recordedToolCalls.push({
        toolCallId: toolCallId || `delete-${Date.now()}`,
        toolName: "deleteClips",
        args: { clipKeys },
        resultSummary: `Deleted ${deletedCount} clip(s): ${clipKeys.join(", ")}`,
        ok: lintSummary.ok,
      })
      return {
        success: true,
        output: JSON.stringify({
          status: "deleted",
          deletedCount,
          remainingClips: bundle.clips.length,
          lintSummary,
        }),
      }
    },
  })

  const validateTimelineTool = buildBaseTool({
    name: "validateTimeline",
    description:
      "Recompile the project into HyperFrames HTML and run @hyperframes/core/lint + static contract checks.",
    inputSchema: z.object({}),
    classifyAction: () => ({ category: "read" }),
    execute: async (_input, { toolCallId }) => {
      const { bundle, lintSummary } = await recompileAndValidateProject(
        projectId,
        {
          saveRevision: false,
        },
      )
      recordedToolCalls.push({
        toolCallId: toolCallId || `validate-${Date.now()}`,
        toolName: "validateTimeline",
        args: {},
        resultSummary: `Validated HTML (${lintSummary.errorCount} errors, ${lintSummary.warningCount} warnings)`,
        ok: lintSummary.ok,
      })
      return {
        success: true,
        output: JSON.stringify({
          ok: lintSummary.ok,
          durationSeconds: bundle.project.durationSeconds,
          clipCount: bundle.clips.length,
          lintSummary,
        }),
      }
    },
  })

  return [
    loadSkillTool,
    getProjectStateTool,
    updateProjectSettingsTool,
    upsertClipsTool,
    deleteClipsTool,
    validateTimelineTool,
  ]
}
