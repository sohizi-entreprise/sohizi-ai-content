import { useState } from "react"
import {
  ALL_ICON_NAMES,
  ArtifactsEmptyIllustration,
  Avatar,
  Badge,
  Button,
  Checkbox,
  Chip,
  CreditBalance,
  DocTab,
  Icon,
  IconButton,
  Input,
  KOLI_STATES,
  Koli,
  LogoLockup,
  LogoMark,
  MenuItem,
  NavItem,
  ProgressBar,
  ProjectPlaceholder,
  SearchField,
  Segment,
  SegmentedControl,
  Select,
  Slider,
  StageStep,
  Toast,
  Toggle,
  Tooltip,
  VisualType,
} from "@sohizi/ui-v2"
import { Section } from "./design-system-section"

export function FoundationsSections() {
  const [segmentValue, setSegmentValue] = useState("Storyboard")
  const [sliderVal, setSliderVal] = useState(50)

  return (
    <>
      {/* 1. Foundations */}
      <Section
        title="Foundations"
        subtitle="Warm coal surfaces, fire gradients, Koli lime (#D9FB52), Host Grotesk & Geist Mono."
      >
        <div className="flex flex-col gap-4">
          <span className="text-[0.75rem] font-medium text-text-secondary">
            Fire Ramp & Semantic Surfaces
          </span>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6 lg:grid-cols-11">
            {[
              { name: "fire-50", hex: "#FFF1D6" },
              { name: "fire-100", hex: "#FFE08A" },
              { name: "fire-200", hex: "#FFC24B" },
              { name: "fire-300", hex: "#FFA53A" },
              { name: "fire-400", hex: "#FF8420" },
              { name: "fire-500", hex: "#FF6A14" },
              { name: "fire-600", hex: "#F04A0C" },
              { name: "fire-700", hex: "#C92A08" },
              { name: "fire-800", hex: "#7A1A08" },
              { name: "fire-900", hex: "#33100A" },
              { name: "fire-950", hex: "#1C0D09" },
            ].map((s) => (
              <div
                key={s.name}
                className="flex flex-col gap-1.5 rounded-sm border border-border-subtle bg-surface-2 p-2"
              >
                <div
                  className="h-9 w-full rounded-xs"
                  style={{ backgroundColor: s.hex }}
                />
                <span className="font-mono text-[0.6875rem] text-text-primary">
                  {s.name}
                </span>
                <span className="font-mono text-[0.625rem] text-text-tertiary">
                  {s.hex}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* 2. Brand & Koli */}
      <Section
        title="Logo & Koli Mascot"
        subtitle="The evolved four-feather hummingbird and Koli across all 9 expressive states."
      >
        <div className="flex flex-wrap items-center gap-8">
          <LogoMark style="Fire" className="size-16" />
          <LogoMark style="Light" className="size-16" />
          <div className="rounded-md bg-action-light p-3">
            <LogoMark style="Dark" className="size-12" />
          </div>
          <LogoLockup style="Fire" className="h-11 w-41" />
          <LogoLockup style="Light" className="h-11 w-41" />
        </div>

        <div className="grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-9">
          {KOLI_STATES.map((st) => (
            <div
              key={st}
              className="flex flex-col items-center gap-2.5 rounded-md border border-border-subtle bg-surface-2 p-4"
            >
              <Koli state={st} className="size-14" />
              <span className="text-[0.75rem] font-medium text-text-secondary">
                {st}
              </span>
            </div>
          ))}
        </div>
      </Section>

      {/* 3. Icons & Illustrations */}
      <Section
        title="Icons & Illustrations"
        subtitle="All 65 24×24 stroke icons, ArtifactsEmptyIllustration, and 6 ProjectPlaceholder styles."
      >
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-10 lg:grid-cols-13">
          {ALL_ICON_NAMES.map((name) => (
            <div
              key={name}
              title={name}
              className="flex flex-col items-center justify-center gap-1.5 rounded-sm border border-border-subtle bg-surface-2 p-2.5"
            >
              <Icon name={name} size={18} />
              <span className="w-full truncate text-center font-mono text-[0.625rem] text-text-tertiary">
                {name}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <ArtifactsEmptyIllustration />
          {(["Ember", "Dusk", "Tide", "Prism", "Gold", "Ash"] as const).map(
            (st) => (
              <div key={st} className="flex flex-col items-center gap-1.5">
                <ProjectPlaceholder style={st} className="h-18 w-14" />
                <span className="font-mono text-[0.6875rem] text-text-tertiary">
                  {st}
                </span>
              </div>
            ),
          )}
        </div>
      </Section>

      {/* 4. Buttons, Chips, Badges & Visual Types */}
      <Section
        title="Buttons, Chips, Badges & Scene Types"
        subtitle="Fire moves the project forward. VisualType colours follow shots across outline, assets, storyboard and timeline."
      >
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="Fire"
            size="L"
            label="Create video"
            lead={<Icon name="sparkles" size={18} />}
          />
          <Button
            variant="Fire"
            size="M"
            label="Approve and generate"
            trail={<Icon name="arrow-right" size={16} />}
          />
          <Button variant="Fire" size="S" label="Export" />
          <Button
            variant="Light"
            size="M"
            label="New project"
            lead={<Icon name="plus" size={16} />}
          />
          <Button variant="Dark" size="M" label="Ask for changes" />
          <Button variant="Ghost" size="M" label="Cancel" />
          <Button variant="Danger" size="M" label="Delete account" />
          <Button variant="Fire" size="M" state="Disabled" label="Disabled" />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <IconButton variant="Fire" size="M" iconName="arrow-up" />
          <IconButton variant="Light" size="M" iconName="play" />
          <IconButton variant="Dark" size="M" iconName="plus" />
          <IconButton variant="Glass" size="M" iconName="maximize" />
          <IconButton variant="Ghost" size="S" iconName="settings" />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Chip
            label="90 seconds"
            icon={<Icon name="clock" size={14} />}
            opensMenu
          />
          <Chip
            label="9:16"
            icon={<Icon name="smartphone" size={14} />}
            opensMenu
            state="Hover"
          />
          <Chip label="Selected chip" state="Selected" />
          <Badge tone="Neutral" label="Draft" />
          <Badge tone="Working" label="Generating" />
          <Badge tone="Ready" label="Ready" />
          <Badge tone="Failed" label="Failed" />
          <Badge tone="Koli" label="Koli" />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <VisualType type="Motion graphic" />
          <VisualType type="Stock" />
          <VisualType type="AI still" />
          <VisualType type="AI video" />
          <VisualType type="Motion graphic" size="Icon" />
          <VisualType type="Stock" size="Icon" />
          <VisualType type="AI still" size="Icon" />
          <VisualType type="AI video" size="Icon" />
        </div>
      </Section>

      {/* 5. Form Controls, Selection & Values */}
      <Section
        title="Form Controls, Selection & Values"
        subtitle="Inputs, selects, search fields, toggles, checkboxes, segmented controls, sliders and progress bars."
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <Input
            label="Project title"
            placeholder="The Great Fire of 1666"
            helperText="Shown on your project card"
          />
          <Input
            label="Focused input"
            state="Focus"
            defaultValue="Pudding Lane, 1666"
          />
          <Input
            label="Error input"
            state="Error"
            defaultValue="Invalid duration"
            errorText="Duration must be under 180 seconds"
          />
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <Select
            label="Narrator voice"
            defaultValue="deep"
            options={[
              { value: "deep", label: "Deep, unhurried" },
              { value: "bright", label: "Bright, quick" },
              { value: "soft", label: "Soft, close" },
            ]}
          />
          <SearchField placeholder="Search assets..." />
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <Toggle checked />
          <Toggle checked={false} />
          <Checkbox checked />
          <Checkbox checked={false} />
          <SegmentedControl
            options={[
              { value: "Script", label: "Script" },
              { value: "Storyboard", label: "Storyboard" },
              { value: "Timeline", label: "Timeline" },
            ]}
            value={segmentValue}
            onValueChange={setSegmentValue}
          />
          <Segment label="Single segment" />
          <Slider value={sliderVal} onValueChange={setSliderVal} />
          <ProgressBar value={70} />
        </div>
      </Section>

      {/* 6. Navigation & Feedback */}
      <Section
        title="Navigation & Feedback"
        subtitle="Sidebar nav items, project stage steps, menu items, doc tabs, toasts, tooltips, credits & avatars."
      >
        <div className="flex flex-wrap items-center gap-4">
          <NavItem label="Home" iconName="house" active />
          <NavItem label="Projects" iconName="folder" />
          <NavItem label="Rail" iconName="compass" size="Rail" active />
          <StageStep number={1} label="Script" state="Done" />
          <StageStep number={2} label="Outline" state="Current" />
          <StageStep number={3} label="Assets" state="Next" />
          <DocTab label="Script" active />
          <DocTab label="Outline" iconName="list-ordered" />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <MenuItem label="Duplicate scene" iconName="copy" shortcut="⌘D" />
          <MenuItem label="Delete scene" state="Danger" />
          <Toast tone="Ready" message="Your draft is ready" />
          <Toast tone="Failed" message="Scene 4 failed to render" />
          <Tooltip label="Shortcut: Space" />
          <CreditBalance amount="2,450" />
          <Avatar initials="SO" />
        </div>
      </Section>
    </>
  )
}
