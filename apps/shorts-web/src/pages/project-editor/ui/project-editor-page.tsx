import { Link, useNavigate } from "@tanstack/react-router"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useCallback, useMemo, useState } from "react"
import {
  Button,
  Dialog,
  ExportDialog,
  Koli,
  ProjectSidebar,
} from "@sohizi/ui-v2"
import { CHAT_WIDTH, useProjectChats } from "../model/use-project-chats"
import { getActiveChatHeaderStatus } from "../model/tool-activity"
import { getTabAfterClose, isDocumentTab } from "../model/right-panel-tab"
import { useProjectAssets } from "../model/use-project-assets"
import { useProjectDocuments } from "../model/use-project-documents"
import {
  buildSelectionPrompt,
  parseSelectionPrompt,
} from "../model/document-selection-prompt"
import { useHyperframesPlayer } from "../model/player"
import { TIMELINE_ZOOM } from "../model/timeline"
import { useCompositionEdits } from "../model/use-composition-edits"
import { ChatResizeHandle } from "./chat-resize-handle"
import { EditorChatPanel } from "./editor-chat-panel"
import { EditorVideoPanel } from "./editor-video-panel"
import { TimelineSettingsPanel } from "./timeline-settings-panel"
import type { RightPanelTab } from "../model/right-panel-tab"
import type { TimelineSelection } from "../model/timeline"
import type { DocumentSelectionContext } from "./editor-document-view"
import type { HfDocumentType } from "@/shared/api"
import { useAccountSidebar } from "@/entities/account"
import { getProjectFormat, getProjectStatus } from "@/entities/project"
import {
  deleteProjectClipMutationOptions,
  getProjectBundleQueryOptions,
} from "@/shared/api"
import { useSidebarSize } from "@/shared/lib"
import { ProjectKoliRefProvider } from "@/features/koli-markdown-editor"

export function ProjectEditorPage({ projectId }: { projectId: string }) {
  const navigate = useNavigate()
  const account = useAccountSidebar()
  const sidebar = useSidebarSize()

  const [promptInput, setPromptInput] = useState("")
  const restorePrompt = useCallback((message: string) => {
    const typed = parseSelectionPrompt(message)?.request ?? message
    setPromptInput((current) => current || typed)
  }, [])
  const [attachedSelection, setAttachedSelection] =
    useState<DocumentSelectionContext | null>(null)
  const [timelineSelection, setTimelineSelection] =
    useState<TimelineSelection | null>(null)
  const [activeTab, setActiveTab] = useState<RightPanelTab>("video")
  const [showCodeTab, setShowCodeTab] = useState(false)
  const [openDocumentTabs, setOpenDocumentTabs] = useState<
    Array<HfDocumentType>
  >([])
  const [assetsTabOpen, setAssetsTabOpen] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [panelOpen, setPanelOpen] = useState(true)
  const [panelFullView, setPanelFullView] = useState(false)
  const [timelineOpen, setTimelineOpen] = useState(false)
  const [timelineZoom, setTimelineZoom] = useState(TIMELINE_ZOOM.min)
  const [chatWidth, setChatWidth] = useState(CHAT_WIDTH.default)

  const bundleQuery = useQuery(getProjectBundleQueryOptions(projectId))

  const {
    activeConversationId,
    chatTitle,
    messages,
    isStreaming,
    isAnyChatStreaming,
    pendingUserMessage,
    streamingStatus,
    streamingText,
    streamingToolCalls,
    streamingSubAgents,
    streamingTodos,
    chatError,
    sidebarChats,
    submitPrompt,
    cancelSelectedChat,
    startNewChat,
  } = useProjectChats({
    projectId,
    bundleData: bundleQuery.data,
    onStartRefused: restorePrompt,
  })

  const handleSelectDocument = useCallback((type: HfDocumentType) => {
    setPanelOpen(true)
    setOpenDocumentTabs((prev) =>
      prev.includes(type) ? prev : [...prev, type],
    )
    setActiveTab(type)
  }, [])

  const handleCloseDocumentTab = useCallback(
    (type: HfDocumentType) => {
      setActiveTab(
        getTabAfterClose({
          closing: type,
          active: activeTab,
          openDocumentTabs,
          assetsTabOpen,
        }),
      )
      setOpenDocumentTabs((prev) => prev.filter((t) => t !== type))
    },
    [activeTab, openDocumentTabs, assetsTabOpen],
  )

  const handleOpenAssets = useCallback(() => {
    setPanelOpen(true)
    setAssetsTabOpen(true)
    setActiveTab("assets")
  }, [])

  const handleCloseAssetsTab = useCallback(() => {
    setActiveTab(
      getTabAfterClose({
        closing: "assets",
        active: activeTab,
        openDocumentTabs,
        assetsTabOpen,
      }),
    )
    setAssetsTabOpen(false)
  }, [activeTab, openDocumentTabs, assetsTabOpen])

  const handleAskKoliWithSelection = useCallback(
    (selection: DocumentSelectionContext) => {
      setPanelFullView(false)
      setAttachedSelection(selection)
    },
    [],
  )

  const handleRunKoliPreset = useCallback(
    (preset: string, selection: DocumentSelectionContext) => {
      if (isStreaming) return
      setPanelFullView(false)
      const presetInstructions: Record<string, string> = {
        Shorter: "Rewrite this selected passage to be shorter and tighter.",
        Punchier:
          "Rewrite this selected passage to be punchier and more vivid.",
        "Simpler words":
          "Rewrite this selected passage using simpler, plainer words.",
        "More tension":
          "Rewrite this selected passage to build more narrative tension.",
        "Easier to say aloud":
          "Rewrite this selected passage so it flows naturally when spoken aloud.",
        "Check this fact":
          "Fact-check this selected passage and update or confirm its accuracy.",
        "Suggest a picture":
          "Suggest a strong visual shot or picture for this selected passage.",
      }
      const instruction =
        presetInstructions[preset] ?? `Apply "${preset}" to this passage.`
      void submitPrompt(buildSelectionPrompt(selection, instruction))
    },
    [isStreaming, submitPrompt],
  )

  const activeDocumentType: HfDocumentType | null =
    panelOpen && isDocumentTab(activeTab) ? activeTab : null

  const { total: assetCount } = useProjectAssets(projectId)

  const { sidebarDocuments } = useProjectDocuments({
    projectId,
    bundleData: bundleQuery.data,
    activeDocumentType,
    onSelectDocument: handleSelectDocument,
  })

  const deleteClipMutation = useMutation({
    ...deleteProjectClipMutationOptions(projectId),
    onSuccess: (updated, clipKey, onMutateResult, context) => {
      deleteProjectClipMutationOptions(projectId).onSuccess?.(
        updated,
        clipKey,
        onMutateResult,
        context,
      )
      setTimelineSelection(null)
    },
  })

  const edits = useCompositionEdits(projectId)

  const project = bundleQuery.data?.project
  const composition = bundleQuery.data?.composition
  const compiledHtml = composition?.compiledHtml || null
  const clips = useMemo(
    () => bundleQuery.data?.clips ?? [],
    [bundleQuery.data?.clips],
  )
  const durationSeconds = composition?.durationSeconds ?? 10

  const player = useHyperframesPlayer(compiledHtml, durationSeconds)

  if (bundleQuery.isLoading) {
    return (
      <div className="flex h-screen items-center justify-center gap-2.5 bg-bg-void text-[0.875rem] text-text-secondary">
        <Koli state="Working" size={36} />
        <span>Opening your project</span>
      </div>
    )
  }

  if (bundleQuery.isError || !project || !composition) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-bg-void text-text-primary">
        <Koli state="Worried" size={48} />
        <p className="text-[0.875rem] text-status-danger">
          This project didn't load.
        </p>
        <Link to="/projects">
          <Button variant="Dark" label="Back to projects" />
        </Link>
      </div>
    )
  }

  const status = getProjectStatus({
    ...project,
    composition,
    clipCount: clips.length,
  })
  const format = getProjectFormat(project)
  const chatStatus = isStreaming
    ? getActiveChatHeaderStatus({
        streamingStatus,
        streamingToolCalls,
        hasStreamingText: Boolean(streamingText),
      })
    : compiledHtml
      ? "Video ready"
      : "Ready when you are"
  const showChat = !(panelOpen && panelFullView)

  const openPanel = () => {
    setPanelOpen(true)
    setActiveTab("video")
  }

  return (
    <ProjectKoliRefProvider projectId={projectId} onSeek={player.seekTo}>
      <div className="flex h-screen gap-1 bg-bg-void p-2 text-text-primary">
        <ProjectSidebar
          size={sidebar.size}
          onToggleCollapse={sidebar.toggle}
          projectTitle={project.title}
          projectMeta={`${format ?? "Video"} · ${composition.durationSeconds}s · ${composition.aspectRatio}`}
          projectImageUrl={status.imageUrl}
          chats={sidebarChats}
          onNewChat={() => {
            setPromptInput("")
            startNewChat()
          }}
          documents={sidebarDocuments}
          assets={{
            id: "assets",
            label: "All assets",
            meta: assetCount > 0 ? String(assetCount) : "None yet",
            active: panelOpen && activeTab === "assets",
            onSelect: handleOpenAssets,
          }}
          {...account}
          onAllProjects={() => void navigate({ to: "/projects" })}
          onExplore={() => void navigate({ to: "/" })}
          onLibrary={() => void navigate({ to: "/projects" })}
        />

        {showChat ? (
          <EditorChatPanel
            panelOpen={panelOpen}
            chatWidth={chatWidth}
            conversationId={activeConversationId}
            chatTitle={chatTitle}
            chatStatus={chatStatus}
            compiledHtml={compiledHtml}
            messages={messages}
            isStreaming={isStreaming}
            pendingUserMessage={pendingUserMessage}
            streamingToolCalls={streamingToolCalls}
            streamingSubAgents={streamingSubAgents}
            streamingTodos={streamingTodos}
            streamingStatus={streamingStatus}
            streamingText={streamingText}
            chatError={chatError}
            promptInput={promptInput}
            attachedSelection={attachedSelection}
            onPromptInputChange={setPromptInput}
            onClearAttachedSelection={() => setAttachedSelection(null)}
            onSubmitPrompt={(message) => void submitPrompt(message)}
            onStopStreaming={cancelSelectedChat}
            onOpenPanel={openPanel}
          />
        ) : null}

        {panelOpen && showChat ? (
          <ChatResizeHandle chatWidth={chatWidth} onResize={setChatWidth} />
        ) : null}

        {panelOpen ? (
          <EditorVideoPanel
            projectId={projectId}
            composition={composition}
            clips={clips}
            compiledHtml={compiledHtml}
            isStreaming={isAnyChatStreaming}
            activeTab={activeTab}
            showCodeTab={showCodeTab}
            openDocumentTabs={openDocumentTabs}
            assetsTabOpen={assetsTabOpen}
            panelFullView={panelFullView}
            timelineOpen={timelineOpen}
            timelineZoom={timelineZoom}
            selection={timelineSelection}
            settingsPanel={
              <TimelineSettingsPanel
                selection={timelineSelection}
                clips={clips}
                composition={composition}
                isStreaming={isStreaming}
                saveFailed={edits.saveFailed}
                onEditClip={edits.editClip}
                onEditComposition={edits.editComposition}
                onAskKoli={(message) => {
                  setPanelFullView(false)
                  void submitPrompt(message)
                }}
                onClose={() => setTimelineSelection(null)}
              />
            }
            isDeletingClip={deleteClipMutation.isPending}
            playerRef={player.playerRef}
            videoFrameRef={player.videoFrameRef}
            playerBlobUrl={player.playerBlobUrl}
            currentTime={player.currentTime}
            durationSeconds={durationSeconds}
            isPlaying={player.isPlaying}
            isMuted={player.isMuted}
            onSelectTab={setActiveTab}
            onCloseCodeTab={() => {
              setShowCodeTab(false)
              if (activeTab === "code") {
                setActiveTab("video")
              }
            }}
            onToggleInspectCode={() => {
              if (activeTab === "code") {
                setActiveTab("video")
              } else {
                setShowCodeTab(true)
                setActiveTab("code")
              }
            }}
            onCloseDocumentTab={handleCloseDocumentTab}
            onCloseAssetsTab={handleCloseAssetsTab}
            onTogglePanelFullView={() => setPanelFullView((v) => !v)}
            onClosePanel={() => {
              setPanelOpen(false)
              setPanelFullView(false)
            }}
            onToggleTimelineOpen={() => setTimelineOpen((v) => !v)}
            onOpenExportModal={() => setShowExportModal(true)}
            onTimelineZoomChange={setTimelineZoom}
            onSelect={setTimelineSelection}
            onDeleteClip={(clipKey) => deleteClipMutation.mutate(clipKey)}
            onSeek={player.seekTo}
            onTogglePlay={player.togglePlay}
            onToggleMute={player.toggleMute}
            onOpenFullscreen={player.openFullscreen}
            onAskKoliWithSelection={handleAskKoliWithSelection}
            onRunKoliPreset={handleRunKoliPreset}
          />
        ) : null}

        <Dialog
          open={showExportModal}
          onOpenChange={setShowExportModal}
          className="max-w-none border-none bg-transparent p-0 shadow-none"
        >
          <ExportDialog
            onClose={() => setShowExportModal(false)}
            onExport={() => setShowExportModal(false)}
          />
        </Dialog>
      </div>
    </ProjectKoliRefProvider>
  )
}
