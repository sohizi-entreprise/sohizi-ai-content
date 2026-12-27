import {
  AccountMenu,
  AllChatsDialog,
  ApprovalDock,
  ApprovalGuard,
  ApprovalMenu,
  ApprovalRequest,
  AssetCard,
  AssetDetails,
  AssetTile,
  AttachMenu,
  AudioClip,
  AutoDock,
  BeatHeader,
  CaptionClip,
  ChatCallout,
  ChatCodeBlock,
  ChatComposer,
  ChatHeading,
  ChatImage,
  ChatInlineCode,
  ChatLink,
  ChatListItem,
  ChatMarkdownListItem,
  ChatMarkdownSpecimen,
  ChatTable,
  Clip,
  CreditsCard,
  DocumentToolbar,
  EmptyState,
  ExportDialog,
  FormatCard,
  FullRequest,
  KoliActivity,
  KoliMessage,
  KoliRail,
  MediaCard,
  MenuRow,
  MessageActions,
  MusicMenu,
  PlanRow,
  PlayerControls,
  Playhead,
  PresetsMenu,
  ProjectBar,
  ProjectRow,
  ProjectSidebar,
  Question,
  QuestionOption,
  Reasoning,
  RecentProject,
  RollTag,
  SceneCard,
  SceneRow,
  SelectedText,
  SelectionBar,
  ShotRow,
  Sidebar,
  SoundAsset,
  SoundCue,
  SourceRow,
  SourceTile,
  StoryComposer,
  TaskSteps,
  ToolStep,
  TrackHeader,
  UserMessage,
  VoiceMenu,
  VoiceTag,
  VoiceTagMenu,
  WebSearch,
} from "@sohizi/ui-v2"
import { Section } from "./design-system-section"

export function StudioSections() {
  return (
    <>
      {/* 7. Formats, Projects & Templates */}
      <Section
        title="Formats, Projects & Templates"
        subtitle="Format cards, media cards, sidebar recent projects, and project rows."
      >
        <div className="flex flex-wrap items-start gap-4">
          <FormatCard
            title="Storytime"
            hint="A true story, narrated"
            iconName="book-open"
            className="w-42"
          />
          <FormatCard
            title="Documentary"
            hint="Real events, retold"
            iconName="landmark"
            selected
            className="w-42"
          />
          <FormatCard
            title="Explainer"
            hint="One idea made clear"
            iconName="lightbulb"
            state="Hover"
            className="w-42"
          />
          <MediaCard kind="Project" className="w-50" />
          <MediaCard
            kind="Template"
            title="One fact, big ending"
            subtitle="Documentary"
            duration="1:30"
            imageUrl="/templates/template-1.jpg"
            state="Hover"
            className="w-45"
          />
        </div>

        <div className="flex flex-wrap items-start gap-4">
          <RecentProject state="Waiting" />
          <RecentProject state="Working" />
          <RecentProject state="Idle" />
          <RecentProject state="Failed" />
        </div>

        <div className="flex flex-col gap-2">
          <ProjectRow state="Waiting" />
          <ProjectRow state="Working" />
          <ProjectRow state="Done" />
        </div>
      </Section>

      {/* 8. Storyboard, Player, Approval & Timeline */}
      <Section
        title="Storyboard, Player, Approval & Timeline"
        subtitle="Scene cards, scene rows, asset tiles, glass player controls, approval docks, and timeline tracks."
      >
        <div className="flex flex-wrap items-start gap-4">
          <SceneCard state="Planned" number="01" />
          <SceneCard state="Generating" number="02" />
          <SceneCard state="Ready" number="03" />
          <SceneCard state="Selected" number="04" />
          <AssetTile />
          <AssetTile selected name="Pudding Lane" role="Location" />
        </div>

        <div className="flex flex-col gap-2.5">
          <SceneRow />
          <SceneRow
            selected
            number="04"
            line="The Lord Mayor looked at the flames and went back to bed."
            visualType="Motion graphic"
          />
        </div>

        <div className="flex flex-col gap-4">
          <PlayerControls className="max-w-180" />
          <ApprovalDock />
          <ApprovalGuard />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <TrackHeader label="Visuals" iconName="film" />
          <Clip type="Motion graphic" name="The spread" />
          <Clip type="Stock" name="Thames archive" />
          <Clip type="AI still" name="Farriner's oven" />
          <Clip type="AI video" name="Pudding Lane" selected />
          <AudioClip type="Voice" />
          <AudioClip type="Music" />
          <CaptionClip />
          <Playhead height={72} />
        </div>
      </Section>

      {/* 9. Koli Co-Director & Tools */}
      <Section
        title="Koli Co-Director & Tools"
        subtitle="Lime belongs to Koli alone: messages, reasoning, tool steps, approval requests, web search, task steps, and questions."
      >
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex flex-col gap-4">
            <KoliMessage />
            <UserMessage />
            <ChatListItem />
            <Reasoning state="Expanded" />
          </div>

          <div className="flex flex-col gap-2">
            <ToolStep state="Done" label="Check the facts" meta="0:06" />
            <ToolStep
              state="Running"
              label="Recording the voiceover"
              meta="0:04"
            />
            <ToolStep
              state="Queued"
              label="Cut scenes to the beat"
              meta="next"
            />
            <ToolStep
              state="Failed"
              label="Render AI video shot"
              meta="retry"
            />
            <ApprovalRequest className="mt-2" />
          </div>

          <div className="flex flex-col gap-4">
            <ChatComposer state="Empty" />
            <ChatComposer
              state="Typing"
              text="Make the ending darker"
              selectedText
            />
            <ChatComposer state="Working" />
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-6 pt-4">
          <WebSearch state="Searching" />
          <WebSearch state="Open" />
          <TaskSteps state="Working" />
          <Question state="Picked" />
          <div className="flex flex-col gap-3">
            <SourceRow />
            <QuestionOption />
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-6 pt-4">
          <KoliActivity state="Working" open={false} />
          <KoliActivity state="Working" open />
          <KoliActivity state="Done" open={false} />
          <KoliActivity state="Done" open />
        </div>

        <div className="flex flex-wrap items-start gap-6 pt-4">
          <ChatCallout />
          <ChatTable />
          <MessageActions />
        </div>

        <div className="flex flex-wrap items-start gap-6 pt-4">
          <ChatImage type="Single" hover />
          <ChatImage type="Gallery" />
          <ChatImage type="Loading" />
          <ChatImage type="Failed" />
        </div>

        <div className="flex flex-wrap items-start gap-8 pt-4">
          <div className="flex w-85 flex-col items-start gap-4">
            <ChatHeading level="H1" />
            <ChatHeading level="H2" />
            <ChatHeading level="H3" />
            <ChatHeading level="H4" />
            <ChatHeading level="H5" />
            <ChatHeading level="H6" />
          </div>

          <div className="flex flex-col items-start gap-4">
            <ChatLink state="Default" />
            <ChatLink state="Hover" />
            <ChatLink state="Visited" />
            <ChatLink state="Source chip" />
            <div className="flex items-center gap-3 pt-1">
              <ChatInlineCode />
              <SourceTile />
            </div>
          </div>

          <div className="flex w-85 flex-col items-start gap-1.5">
            <ChatMarkdownListItem type="Bullet" level="1" />
            <ChatMarkdownListItem type="Bullet" level="2" />
            <ChatMarkdownListItem type="Numbered" level="1" />
            <ChatMarkdownListItem type="Numbered" level="2" />
            <ChatMarkdownListItem type="Task open" level="1" />
            <ChatMarkdownListItem type="Task open" level="2" />
            <ChatMarkdownListItem type="Task done" level="1" />
            <ChatMarkdownListItem type="Task done" level="2" />
          </div>

          <div className="flex w-85 flex-col items-start gap-5">
            <ChatCodeBlock state="Default" />
            <ChatCodeBlock state="Copied" />
            <ChatCodeBlock state="Long" />
          </div>

          <ChatMarkdownSpecimen />
        </div>
      </Section>

      {/* 10. Writing, Script, Outline & Assets */}
      <Section
        title="Writing, Script, Outline & Assets"
        subtitle="Story composer, floating toolbars, voice tags, plan rows, outline beats, asset cards, and full requests."
      >
        <StoryComposer />
        <div className="flex flex-wrap items-center gap-4">
          <DocumentToolbar />
          <SelectionBar />
        </div>
        <div className="flex flex-wrap items-start gap-6">
          <PresetsMenu />
          <SelectedText />
          <div className="flex flex-col gap-2">
            <VoiceTag tag="[quiet, close to the mic]" />
            <VoiceTag tag="[faster, tense]" selected />
            <div className="flex gap-2">
              <RollTag role="A-roll" />
              <RollTag role="B-roll" />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <PlanRow />
          <PlanRow
            state="Playing"
            number="2"
            time="0:08"
            line="By midnight, three hundred houses were gone."
            shot="Map of London streets turning ember orange"
          />
          <AutoDock />
        </div>

        <div className="flex flex-col gap-3">
          <BeatHeader state="Folded" />
          <ShotRow />
          <div className="flex flex-wrap items-start gap-4">
            <SoundCue />
            <AssetCard state="Ready" />
            <AssetCard state="Selected" />
            <AssetCard state="Making" />
            <SoundAsset state="Ready" />
            <SoundAsset state="Selected" />
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-6">
          <AssetDetails kind="Picture" />
          <AssetDetails kind="Narration" />
          <EmptyState />
        </div>

        <FullRequest kind="Picture" />
      </Section>

      {/* 11. Menus & App Shell */}
      <Section
        title="Menus & App Shell"
        subtitle="Attach, Approval, Voice Tag, Music, Voice & Account menus, CreditsCard, ProjectBar, Sidebar, ProjectSidebar, AllChatsDialog, and ExportDialog."
      >
        <div className="flex flex-wrap items-start gap-6">
          <AttachMenu />
          <ApprovalMenu />
          <VoiceTagMenu />
          <MusicMenu />
          <VoiceMenu />
          <AccountMenu />
          <CreditsCard className="w-58" />
          <MenuRow title="Standalone menu row" helper="With helper copy" />
        </div>

        <div className="overflow-x-auto rounded-lg border border-border-subtle">
          <ProjectBar stage="Video" />
        </div>

        <div className="flex flex-wrap items-start gap-6">
          <Sidebar
            size="Full"
            recentProjects={[
              {
                id: "1",
                title: "The bakery that burned London",
                state: "Waiting",
              },
              { id: "2", title: "Why the sky is blue", state: "Working" },
              { id: "3", title: "Launch day", state: "Idle" },
            ]}
            credits={{
              amount: "3,000",
              progress: 100,
              note: "About 12 videos this month",
            }}
            className="h-180"
          />
          <Sidebar size="Rail" className="h-180" />
          <ProjectSidebar
            size="Full"
            projectTitle="The bakery that burned London"
            projectMeta="Documentary · 90s · 9:16"
            chats={[
              {
                id: "1",
                label: "Script for the bakery",
                meta: "now",
                active: true,
              },
              { id: "2", label: "Change the narrator", meta: "2h" },
              { id: "3", label: "Try a darker ending", meta: "Yesterday" },
              { id: "4", label: "Sound effects on scene 4", meta: "3d" },
            ]}
            documents={[
              {
                id: "script",
                label: "Script",
                meta: "225w",
              },
              {
                id: "outline",
                label: "Outline",
                meta: "8 scenes",
              },
              {
                id: "storyboard",
                label: "Storyboard",
                meta: "1:28",
                active: true,
              },
            ]}
            assets={{ id: "assets", label: "All assets", meta: "12" }}
            credits="2,450"
            className="h-180"
          />
          <ProjectSidebar size="Rail" className="h-180" />
          <KoliRail className="h-180" />
          <AllChatsDialog
            projectTitle="The bakery that burned"
            chats={[
              {
                id: "1",
                label: "Script for the bakery",
                meta: "now",
                active: true,
              },
              { id: "2", label: "Change the narrator", meta: "2h" },
              { id: "3", label: "Try a darker ending", meta: "5h" },
              { id: "4", label: "Sound effects on scene 4", meta: "2d" },
              { id: "5", label: "Cut 15 seconds from the middle", meta: "3d" },
              { id: "6", label: "Different opening line", meta: "4d" },
              { id: "7", label: "Check historical dates", meta: "5d" },
              { id: "8", label: "Add captions in Spanish", meta: "2w" },
              { id: "9", label: "First draft notes", meta: "3w" },
            ]}
          />
          <ExportDialog />
        </div>
      </Section>
    </>
  )
}
