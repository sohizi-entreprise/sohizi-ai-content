import type { AgentJob } from "@/type"
import { streamEvents, type AgentHooks } from "@/agent/runtime"
import type { Session } from "../session"
import { refreshAgentJobs } from "../tools/job-sync"
import {
  formatJobUpdateNote,
  formatPendingJobReminder,
} from "../tools/job-status"

function progressTextForJob(job: AgentJob): string {
  if (job.status === "failed") {
    return job.error
      ? `Job ${job.label} failed: ${job.error}`
      : `Job ${job.label} failed`
  }
  return `Job ${job.label} completed`
}

export function createFilmStudioJobsHook(): AgentHooks<Session> {
  let pendingJobReminderSent = false

  return {
    async *afterStep({ context: session, state, injectContextNote }) {
      if (state.getState().jobs.length === 0) {
        return
      }

      await refreshAgentJobs(session.projectId, state)
      const completed = state.getUnnotifiedTerminalJobs()
      if (completed.length === 0) {
        return
      }

      injectContextNote(formatJobUpdateNote(completed))
      state.markJobsNotified(completed.map((job) => job.jobId))

      for (const job of completed) {
        yield {
          type: streamEvents.progressUpdate,
          toolCallId: job.toolCallId,
          text: progressTextForJob(job),
        }
      }
    },

    beforeExit({ state }) {
      if (!pendingJobReminderSent && state.hasPendingJobs()) {
        pendingJobReminderSent = true
        return {
          preventExit: true,
          contextNote: formatPendingJobReminder(state.getPendingJobs()),
        }
      }
    },

    onRunFinally({ state }) {
      state.dropNotifiedTerminalJobs()
    },
  }
}
