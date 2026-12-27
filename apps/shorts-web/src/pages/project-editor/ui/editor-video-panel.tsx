import { useEffect, useState } from "react"
import {
  Button,
  DocTab,
  Icon,
  IconButton,
  PlayerControls,
  SaveStatus,
} from "@sohizi/ui-v2"
import { isDocumentTab } from "../model/right-panel-tab"
import { SKIP_SECONDS } from "../model/timeline"
import { DOCUMENT_TYPE_LABELS } from "../model/use-project-documents"
import { AssetsView } from "./assets-view"
import { EditorDocumentView } from "./editor-document-view"
import { EditorTimeline } from "./editor-timeline"
import type {
  DocumentSaveStatus,
  DocumentSelectionContext,
} from "./editor-document-view"
import type { RightPanelTab } from "../model/right-panel-tab"
import type { TimelineSelection } from "../model/timeline"
import type { HyperframesPlayerElement } from "../model/player"
import type { HfComposition, HfDocumentType, HfVideoClip } from "@/shared/api"
import { formatClock } from "@/shared/lib"

export function EditorVideoPanel({
  projectId,
  composition,
  clips,
  compiledHtml,
  isStreaming,
  activeTab,
  showCodeTab,
  openDocumentTabs,
  assetsTabOpen,
  panelFullView,
  timelineOpen,
  timelineZoom,
  selection,
  settingsPanel,
  isDeletingClip,
  playerRef,
  videoFrameRef,
  playerBlobUrl,
  currentTime,
  durationSeconds,
  isPlaying,
  isMuted,
  onSelectTab,
  onCloseCodeTab,
  onToggleInspectCode,
  onCloseDocumentTab,
  onCloseAssetsTab,
  onTogglePanelFullView,
  onClosePanel,
  onToggleTimelineOpen,
  onOpenExportModal,
  onTimelineZoomChange,
  onSelect,
  onDeleteClip,
  onSeek,
  onTogglePlay,
  onToggleMute,
  onOpenFullscreen,
  onAskKoliWithSelection,
  onRunKoliPreset,
}: {
  projectId: string
  composition: HfComposition
  clips: ReadonlyArray<HfVideoClip>
  compiledHtml: string | null
  isStreaming: boolean
  activeTab: RightPanelTab
  showCodeTab: boolean
  openDocumentTabs: ReadonlyArray<HfDocumentType>
  assetsTabOpen: boolean
  panelFullView: boolean
  timelineOpen: boolean
  timelineZoom: number
  selection: TimelineSelection | null
  /** Settings for whatever is selected on the timeline, beside the video. */
  settingsPanel: React.ReactNode
  isDeletingClip: boolean
  playerRef: React.RefObject<HyperframesPlayerElement | null>
  videoFrameRef: React.RefObject<HTMLDivElement | null>
  playerBlobUrl: string | null
  currentTime: number
  durationSeconds: number
  isPlaying: boolean
  isMuted: boolean
  onSelectTab: (tab: RightPanelTab) => void
  onCloseCodeTab: () => void
  onToggleInspectCode: () => void
  onCloseDocumentTab: (type: HfDocumentType) => void
  onCloseAssetsTab: () => void
  onTogglePanelFullView: () => void
  onClosePanel: () => void
  onToggleTimelineOpen: () => void
  onOpenExportModal: () => void
  onTimelineZoomChange: (zoom: number | ((prev: number) => number)) => void
  onSelect: (selection: TimelineSelection) => void
  onDeleteClip: (clipKey: string) => void
  onSeek: (timeSec: number) => void
  onTogglePlay: () => void
  onToggleMute: () => void
  onOpenFullscreen: () => void
  onAskKoliWithSelection?: (selection: DocumentSelectionContext) => void
  onRunKoliPreset?: (
    preset: string,
    selection: DocumentSelectionContext,
  ) => void
}) {
  const playheadPct = Math.min(
    100,
    (currentTime / Math.max(durationSeconds, 0.1)) * 100,
  )
  const activeDocumentType = isDocumentTab(activeTab) ? activeTab : null
  const [documentSaveStatus, setDocumentSaveStatus] =
    useState<DocumentSaveStatus>("saved")
  const [historyOpen, setHistoryOpen] = useState(false)

  useEffect(() => {
    setHistoryOpen(false)
    setDocumentSaveStatus("saved")
  }, [activeDocumentType])

  return (
    <section
      aria-label="Workspace panel"
      className="flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-lg bg-bg-canvas"
    >
      <header className="flex h-14 shrink-0 items-center gap-1 px-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          <DocTab
            label="Video"
            iconName="film"
            active={activeTab === "video"}
            onSelect={() => onSelectTab("video")}
            onClose={onClosePanel}
          />
          {showCodeTab ? (
            <DocTab
              label="HTML"
              iconName="code"
              active={activeTab === "code"}
              onSelect={() => onSelectTab("code")}
              onClose={onCloseCodeTab}
            />
          ) : null}
          {assetsTabOpen ? (
            <DocTab
              label="Assets"
              iconName="images"
              active={activeTab === "assets"}
              onSelect={() => onSelectTab("assets")}
              onClose={onCloseAssetsTab}
            />
          ) : null}
          {openDocumentTabs.map((docType) => (
            <DocTab
              key={docType}
              label={DOCUMENT_TYPE_LABELS[docType]}
              iconName="file-text"
              active={activeTab === docType}
              onSelect={() => onSelectTab(docType)}
              onClose={() => onCloseDocumentTab(docType)}
            />
          ))}
        </div>
        {activeDocumentType ? (
          <>
            <SaveStatus state={documentSaveStatus} />
            <IconButton
              variant="Ghost"
              size="S"
              iconName="clock"
              label="Version history"
              aria-pressed={historyOpen}
              aria-expanded={historyOpen}
              onClick={() => setHistoryOpen((open) => !open)}
            />
          </>
        ) : null}
        {compiledHtml && !activeDocumentType && activeTab !== "assets" ? (
          <IconButton
            variant="Ghost"
            size="S"
            iconName="code"
            label={activeTab === "code" ? "Show video" : "Inspect HTML"}
            aria-pressed={activeTab === "code"}
            onClick={onToggleInspectCode}
          />
        ) : null}
        <IconButton
          variant="Ghost"
          size="S"
          iconName="maximize"
          label={panelFullView ? "Show chat" : "Full view"}
          aria-pressed={panelFullView}
          onClick={onTogglePanelFullView}
        />
        <IconButton
          variant="Ghost"
          size="S"
          iconName="panel-right"
          label="Close panel"
          onClick={onClosePanel}
        />
      </header>

      {activeDocumentType ? (
        <EditorDocumentView
          projectId={projectId}
          documentType={activeDocumentType}
          historyOpen={historyOpen}
          onHistoryOpenChange={setHistoryOpen}
          onSaveStatusChange={setDocumentSaveStatus}
          onAskKoliWithSelection={onAskKoliWithSelection}
          onRunKoliPreset={onRunKoliPreset}
        />
      ) : activeTab === "assets" ? (
        <AssetsView projectId={projectId} />
      ) : activeTab === "code" ? (
        <div className="mx-6 mb-6 flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-border-subtle bg-surface-1">
          <div className="border-b border-border-subtle px-4 py-2.5 font-mono text-[0.75rem] text-text-secondary">
            Compiled HyperFrames index.html (
            {(compiledHtml?.length ?? 0).toLocaleString()} chars)
          </div>
          <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-[0.6875rem] leading-4 text-text-secondary">
            {compiledHtml}
          </pre>
        </div>
      ) : compiledHtml ? (
        <div
          className={
            timelineOpen
              ? "flex min-h-0 flex-1 flex-col gap-2"
              : "flex min-h-0 flex-1 flex-col gap-4 pb-6"
          }
        >
          <div className="flex min-h-0 flex-1 gap-2">
            <div className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden px-6 pt-2">
              <div
                aria-hidden
                className="bg-fire-glow pointer-events-none absolute top-1/2 left-1/2 h-[70%] w-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[3.75rem]"
              />
              <div
                ref={videoFrameRef}
                className="shadow-float relative max-h-full max-w-full overflow-hidden rounded-md bg-bg-void"
                style={{
                  aspectRatio: `${composition.width} / ${composition.height}`,
                  height:
                    composition.height >= composition.width ? "100%" : "auto",
                  width:
                    composition.width > composition.height ? "100%" : "auto",
                }}
              >
                {playerBlobUrl ? (
                  <hyperframes-player
                    ref={playerRef}
                    src={playerBlobUrl}
                    loop
                    muted={isMuted}
                    width={composition.width}
                    height={composition.height}
                    className="block size-full"
                  />
                ) : null}
              </div>
            </div>
            {timelineOpen ? settingsPanel : null}
          </div>

          {timelineOpen ? null : (
            <div className="shrink-0 px-6">
              <PlayerControls
                playing={isPlaying}
                muted={isMuted}
                currentTime={formatClock(currentTime)}
                duration={formatClock(durationSeconds)}
                progress={playheadPct}
                onPlayToggle={onTogglePlay}
                onSkipBack={() => onSeek(currentTime - SKIP_SECONDS)}
                onSkipForward={() => onSeek(currentTime + SKIP_SECONDS)}
                onSeek={(pct) => onSeek((pct / 100) * durationSeconds)}
                onMuteToggle={onToggleMute}
                onFullscreen={onOpenFullscreen}
              />
            </div>
          )}

          <div className="flex shrink-0 items-center justify-center gap-2">
            <Button
              variant="Dark"
              size="M"
              label={timelineOpen ? "Hide timeline" : "Open timeline"}
              lead={<Icon name="layers" size={16} />}
              aria-expanded={timelineOpen}
              onClick={onToggleTimelineOpen}
            />
            <Button
              variant="Fire"
              size="M"
              label="Export"
              lead={<Icon name="download" size={16} />}
              onClick={onOpenExportModal}
            />
          </div>

          {timelineOpen ? (
            <EditorTimeline
              clips={clips}
              transitions={composition.transitions}
              durationSeconds={durationSeconds}
              currentTime={currentTime}
              isPlaying={isPlaying}
              timelineZoom={timelineZoom}
              selection={selection}
              isDeletingClip={isDeletingClip}
              onTimelineZoomChange={onTimelineZoomChange}
              onSelect={onSelect}
              onDeleteClip={onDeleteClip}
              onSeek={onSeek}
              onTogglePlay={onTogglePlay}
            />
          ) : null}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <span className="flex size-10 items-center justify-center rounded-md border border-border-subtle bg-surface-3 text-text-primary">
            <Icon
              name={isStreaming ? "loader" : "film"}
              size={18}
              className={isStreaming ? "animate-spin" : undefined}
            />
          </span>
          <div className="flex flex-col items-center gap-1">
            <h2 className="text-[1.25rem] leading-6.5 font-medium tracking-[-0.015rem] text-text-primary">
              {isStreaming ? "Koli is making your video" : "No video yet"}
            </h2>
            <p className="max-w-90 text-[0.875rem] leading-5.25 text-text-secondary">
              {isStreaming
                ? "It appears here as soon as the first version is ready."
                : "Tell Koli your idea in the chat and the video appears here."}
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
