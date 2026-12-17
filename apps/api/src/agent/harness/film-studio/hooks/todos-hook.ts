import type { AgentHooks } from "@/agent/runtime"
import type { Session } from "../session"

export function createFilmStudioTodosHook(): AgentHooks<Session> {
  return {
    onRunFinally({ state }) {
      state.clearDoneTodos()
    },
  }
}
