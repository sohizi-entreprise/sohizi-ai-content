import { describe, expect, it } from "bun:test"
import { AgentStateManager } from "@/agent/runtime"
import type { HfToolCallRecord } from "../model"
import {
  listReferencesFn,
  searchAssetsFn,
  setAssetToolsDepsForTests,
} from "./assets"
import { patchDocumentFn, writeDocumentFn } from "./documents"
import { buildAgentToolsForRole } from "./index"
import { submitReceiptFn, submitReceiptSchema } from "./receipt"
import { buildTaskTools } from "./task"

describe("Harness Role Tools & Ownership Enforcement", () => {
  it("enforces document write ownership and researcher append-only constraint before touching DB", async () => {
    const recorded: HfToolCallRecord[] = []

    const directorDenied = await writeDocumentFn(
      { type: "plan", content: "# Plan", strategy: "overwrite" },
      {
        projectId: "00000000-0000-0000-0000-000000000001",
        recordedToolCalls: recorded,
        agentName: "director",
      },
    )
    expect(directorDenied.success).toBe(false)
    expect(directorDenied.output).toContain("Permission denied")

    const editorDenied = await writeDocumentFn(
      { type: "script", content: "# Script", strategy: "overwrite" },
      {
        projectId: "00000000-0000-0000-0000-000000000001",
        recordedToolCalls: recorded,
        agentName: "video-editor",
      },
    )
    expect(editorDenied.success).toBe(false)

    const researcherPatchDenied = await patchDocumentFn(
      {
        type: "research",
        oldText: "old",
        newText: "new",
        replaceAll: false,
      },
      {
        projectId: "00000000-0000-0000-0000-000000000001",
        recordedToolCalls: recorded,
        agentName: "researcher",
      },
    )
    expect(researcherPatchDenied.success).toBe(false)
    expect(researcherPatchDenied.output).toContain("append-only")
  })

  it("validates submitReceipt schema and stores receipt in holder", () => {
    expect(
      submitReceiptSchema.safeParse({
        status: "blocked",
        summary: "Missing brand logo",
        changed: [],
        needs: [],
      }).success,
    ).toBe(false)

    const validBlocked = submitReceiptSchema.safeParse({
      status: "blocked",
      summary: "Missing brand logo",
      changed: [],
      needs: ["Brand SVG logo"],
    })
    expect(validBlocked.success).toBe(true)

    const holder: { taskId: string; receipt: unknown } = {
      taskId: "t_motion",
      receipt: null,
    }
    const res = submitReceiptFn(
      {
        status: "done",
        summary: "Built intro kinetic card",
        changed: ["sc01-title"],
        needs: [],
      },
      holder as Parameters<typeof submitReceiptFn>[1],
    )
    expect(res.success).toBe(true)
    expect(holder.receipt).toEqual({
      taskId: "t_motion",
      status: "done",
      summary: "Built intro kinetic card",
      changed: ["sc01-title"],
      needs: [],
    })
  })

  it("executes searchAssets, listReferences, manageTask, and scopes loadSkill per role", async () => {
    setAssetToolsDepsForTests({
      queryProjectAssets: async (_pid, input) => {
        const all = [
          {
            id: "a1",
            projectId: "p1",
            requestId: null,
            fontId: null,
            attribution: null,
            name: "Product Hero Shot",
            type: "image" as const,
            source: "user_uploaded" as const,
            usage: "main_footage" as const,
            storageKey: "projects/p1/hero.png",
            url: "https://cdn.example.com/hero.png",
            metadata: {
              type: "image" as const,
              mimeType: "image/png",
              width: 1920,
              height: 1080,
            },
            aiAnalysisMetadata: {
              type: "image" as const,
              summary: "Laptop on desk",
              tags: ["laptop"],
            },
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ]
        return input.query === "missing" ? [] : all
      },
      queryProjectReferences: async () => [
        {
          id: "r1",
          type: "brand",
          name: "Sohizi Brand",
          slug: "sohizi-brand",
          description: "Warm coal and fire orange palette",
          attributes: { colors: ["#ff6a14", "#0b0a09"] },
          assetId: "a1",
          imageUrl: null,
        },
      ],
    })

    try {
      const recorded: HfToolCallRecord[] = []
      const found = await searchAssetsFn(
        { query: "laptop", limit: 10 },
        { projectId: "p1", recordedToolCalls: recorded },
      )
      expect(found.success).toBe(true)
      expect(JSON.parse(found.output).assets).toHaveLength(1)

      const refs = await listReferencesFn(
        { type: "brand" },
        { projectId: "p1", recordedToolCalls: recorded },
      )
      expect(refs.success).toBe(true)
      expect(JSON.parse(refs.output).references[0].slug).toBe("sohizi-brand")

      const state = new AgentStateManager()
      const [manageTask] = buildTaskTools(recorded)
      await manageTask!.params.execute(
        {
          action: "set",
          body: { tasks: [{ id: "step1", task: "Write brief" }] },
        },
        {
          state,
          context: {},
          session: {},
          abortSignal: new AbortController().signal,
          artifacts: new Map(),
          runId: "run-todo-1",
          toolCallId: "tc-todo-1",
        },
      )
      expect(state.todos).toEqual([
        { id: "step1", task: "Write brief", status: "pending" },
      ])

      const editorTools = buildAgentToolsForRole({
        agentName: "video-editor",
        projectId: "p1",
        payer: { organizationId: "org-1", userId: "user-1" },
        recordedToolCalls: recorded,
        receiptHolder: { taskId: "t1", receipt: null },
      })
      const editorToolNames = editorTools.tools.map((t) => t.params.name)
      expect(editorToolNames).toContain("loadSkill")
      expect(editorToolNames).toContain("submitReceipt")
      expect(editorToolNames).not.toContain("waitRequest")
      expect(editorToolNames).not.toContain("delegateTasks")
      expect(editorTools.readOnlyToolNames.has("getCompositionState")).toBe(
        true,
      )
      expect(editorTools.readOnlyToolNames.has("patchClip")).toBe(false)
    } finally {
      setAssetToolsDepsForTests(null)
    }
  })
})
