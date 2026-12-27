import { describe, expect, it } from "bun:test"
import {
  getHfAgentDefinition,
  HF_WORKER_AGENT_NAMES,
  MAX_CONCURRENT_SUB_AGENTS_PER_RUN,
} from "../agents/registry"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import { HarnessEventBus } from "./event-bus"
import { JobManager } from "./job-manager"
import { validateTaskGraph } from "./task-graph"
import { TaskScheduler, type WorkerRunnerFn } from "./task-scheduler"

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function makeScheduler(
  runWorker: WorkerRunnerFn,
  initialTasks?: ConstructorParameters<typeof TaskScheduler>[0]["initialTasks"],
) {
  const eventBus = new HarnessEventBus()
  return new TaskScheduler({
    allowedAgents: new Set(HF_WORKER_AGENT_NAMES),
    agentLabel: (a) => getHfAgentDefinition(a as HfVideoAgentName).label,
    roleMaxParallel: (a) =>
      getHfAgentDefinition(a as HfVideoAgentName).maxParallel,
    globalMaxParallel: MAX_CONCURRENT_SUB_AGENTS_PER_RUN,
    rootSignal: new AbortController().signal,
    eventBus,
    runWorker,
    initialTasks,
  })
}

describe("TaskGraph, TaskScheduler & JobManager", () => {
  const emptyExisting = new Map()
  const allowed = new Set(HF_WORKER_AGENT_NAMES)

  it("detects duplicate IDs, missing dependencies, self-dependencies, and cycles", () => {
    expect(
      validateTaskGraph(
        [
          { id: "t1", agent: "planner", goal: "A" },
          { id: "t1", agent: "researcher", goal: "B" },
        ],
        emptyExisting,
        allowed,
      ).ok,
    ).toBe(false)

    expect(
      validateTaskGraph(
        [{ id: "t1", agent: "planner", goal: "A", dependsOn: ["missing"] }],
        emptyExisting,
        allowed,
      ).ok,
    ).toBe(false)

    expect(
      validateTaskGraph(
        [{ id: "t1", agent: "planner", goal: "A", dependsOn: ["t1"] }],
        emptyExisting,
        allowed,
      ).ok,
    ).toBe(false)

    const cycle = validateTaskGraph(
      [
        { id: "t1", agent: "researcher", goal: "A", dependsOn: ["t3"] },
        { id: "t2", agent: "script-writer", goal: "B", dependsOn: ["t1"] },
        { id: "t3", agent: "planner", goal: "C", dependsOn: ["t2"] },
      ],
      emptyExisting,
      allowed,
    )
    expect(cycle.ok).toBe(false)
    if (!cycle.ok) {
      expect(cycle.error).toContain("Cycle detected")
    }
  })

  it("enforces dependency order and per-role concurrency limits", async () => {
    const events: string[] = []
    let activePlanners = 0
    let maxObservedPlanners = 0
    let activeMotion = 0
    let maxObservedMotion = 0

    const scheduler = makeScheduler(async ({ task }) => {
      events.push(`start:${task.id}`)
      if (task.agent === "planner") {
        activePlanners += 1
        maxObservedPlanners = Math.max(maxObservedPlanners, activePlanners)
      }
      if (task.agent === "motion-designer") {
        activeMotion += 1
        maxObservedMotion = Math.max(maxObservedMotion, activeMotion)
      }
      await sleep(25)
      if (task.agent === "planner") activePlanners -= 1
      if (task.agent === "motion-designer") activeMotion -= 1
      events.push(`end:${task.id}`)
      return {
        receipt: {
          taskId: task.id,
          status: "done",
          changed: [task.id],
          summary: `Done ${task.id}`,
          needs: [],
        },
        usage: null,
      }
    })

    const res = scheduler.enqueueGraph([
      { id: "p1", agent: "planner", goal: "Plan part 1" },
      { id: "p2", agent: "planner", goal: "Plan part 2" },
      {
        id: "m1",
        agent: "motion-designer",
        goal: "Motion 1",
        dependsOn: ["p1"],
      },
      {
        id: "m2",
        agent: "motion-designer",
        goal: "Motion 2",
        dependsOn: ["p1"],
      },
    ])

    expect(res.ok).toBe(true)
    await scheduler.waitForWake(new AbortController().signal)
    expect(scheduler.hasActiveTasks()).toBe(false)

    expect(maxObservedPlanners).toBe(1)
    expect(maxObservedMotion).toBe(2)
    expect(events.indexOf("end:p1")).toBeLessThan(events.indexOf("start:m1"))
    expect(events.indexOf("end:p1")).toBeLessThan(events.indexOf("start:m2"))
  })

  it("isolates worker failures, blocks dependents, and wakes immediately on failure", async () => {
    const scheduler = makeScheduler(async ({ task }) => {
      await sleep(10)
      if (task.id === "bad") {
        return {
          receipt: {
            taskId: task.id,
            status: "failed",
            changed: [],
            summary: "Source unreachable",
            needs: [],
          },
          usage: null,
        }
      }
      await sleep(30)
      return {
        receipt: {
          taskId: task.id,
          status: "done",
          changed: [task.id],
          summary: "Succeeded independently",
          needs: [],
        },
        usage: null,
      }
    })

    scheduler.enqueueGraph([
      { id: "bad", agent: "researcher", goal: "Fetch broken URL" },
      { id: "good", agent: "researcher", goal: "Fetch valid URL" },
      {
        id: "downstream",
        agent: "script-writer",
        goal: "Write script",
        dependsOn: ["bad"],
      },
    ])

    await scheduler.waitForWake(new AbortController().signal)
    expect(scheduler.hasUrgentUnnotifiedEvent()).toBe(true)
    expect(scheduler.getTask("downstream")?.status).toBe("blocked")

    await sleep(35)
    await scheduler.drainAll()
    expect(scheduler.getTask("good")?.status).toBe("done")
  })

  it("marks running/queued checkpoint tasks as interrupted on restart and tracks hf_requests in JobManager", async () => {
    const recovered = makeScheduler(
      async ({ task }) => ({
        receipt: {
          taskId: task.id,
          status: "done",
          changed: [],
          summary: "ok",
          needs: [],
        },
        usage: null,
      }),
      [
        {
          id: "stale-1",
          agent: "video-editor",
          label: "Video editor",
          goal: "Cut scene 1",
          dependsOn: [],
          skills: [],
          status: "running",
          notified: false,
        },
      ],
    )
    expect(recovered.getTask("stale-1")?.status).toBe("interrupted")

    let currentStatus: "pending" | "completed" = "pending"
    const jm = new JobManager({
      projectId: "proj-1",
      fetchBatch: async () => [
        {
          requestId: "req-1",
          assetType: "video",
          status: currentStatus,
          error: null,
          assets:
            currentStatus === "completed"
              ? [
                  {
                    id: "asset-99",
                    name: "Drone shot",
                    type: "video",
                    url: "https://cdn.example.com/drone.mp4",
                  },
                ]
              : [],
        },
      ],
    })

    jm.trackRequest({
      requestId: "req-1",
      assetType: "video",
      label: "Drone shot",
    })
    expect(await jm.refreshAndDrainNotes()).toBeNull()

    currentStatus = "completed"
    const note = await jm.refreshAndDrainNotes()
    expect(note).toContain("asset-99")
    expect(await jm.refreshAndDrainNotes()).toBeNull()
  })
})
