import { describe, expect, it } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import { ChatAgentsBlock } from "./chat-agents-block"

describe("ChatAgentsBlock", () => {
  it("renders todo list and expandable sub-agent rows both live and after reload", () => {
    const liveHtml = renderToStaticMarkup(
      <ChatAgentsBlock
        todos={[
          { id: "1", task: "Verify product claims", status: "done" },
          { id: "2", task: "Build kinetic intro", status: "in_progress" },
        ]}
        subAgents={[
          {
            taskId: "t1",
            agent: "researcher",
            label: "Researcher",
            goal: "Verify founding year",
            status: "done",
            liveStatus: null,
            text: "Checked company page.",
            toolCalls: [
              {
                toolCallId: "tc-1",
                toolName: "webSearch",
                args: { query: "founding year" },
                resultSummary: "Found 3 results",
                ok: true,
              },
            ],
            summary: "Verified founding year in cl_founding.",
            changed: ["cl_founding"],
            needs: [],
            error: null,
            startedAt: Date.now() - 3000,
            durationMs: 3000,
          },
        ]}
      />,
    )

    expect(liveHtml).toContain("Verify product claims")
    expect(liveHtml).toContain("Build kinetic intro")
    expect(liveHtml).toContain("1/2")
    expect(liveHtml).toContain("<details")
    expect(liveHtml).toContain("Researcher")
    expect(liveHtml).toContain("Verified founding year in cl_founding.")
    expect(liveHtml).toContain("Searched the web")

    const reloadedHtml = renderToStaticMarkup(
      <ChatAgentsBlock
        persistedSubAgents={[
          {
            taskId: "t_edit",
            agent: "video-editor",
            label: "Video editor",
            goal: "Assemble timeline cut",
            status: "blocked",
            summary: "Blocked awaiting brand voiceover consent",
            changed: [],
            needs: ["Recorded voice consent"],
            toolCalls: [],
            startedAt: 1000,
            durationMs: 4000,
          },
        ]}
      />,
    )

    expect(reloadedHtml).toContain("Video editor")
    expect(reloadedHtml).toContain("Blocked awaiting brand voiceover consent")
    expect(reloadedHtml).toContain("Needs: Recorded voice consent")
  })
})
