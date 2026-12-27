import { useState } from "react"
import { ActionMenu, Button, Chip, EmptyState, Icon, Koli } from "@sohizi/ui-v2"
import { getVisibleSections } from "../model/asset-sections"
import { useProjectAssets } from "../model/use-project-assets"
import { AddAssetDialog } from "./add-asset-dialog"
import { AssetSectionGrid } from "./asset-section-grid"
import { CreateReferenceDialog } from "./create-reference-dialog"
import { FontPickerDialog } from "./font-picker-dialog"
import type { ActionMenuOption } from "@sohizi/ui-v2"
import type { AssetFilter } from "../model/asset-sections"
import type { AssetUploadKind } from "../model/asset-upload"

type AddableAsset = AssetUploadKind | "font"
type OpenDialog = "media" | "font" | "reference"

const ADD_OPTIONS: Array<ActionMenuOption<AddableAsset>> = [
  { value: "image", label: "Image", iconName: "image" },
  { value: "video", label: "Video", iconName: "video" },
  { value: "audio", label: "Audio", iconName: "music" },
  { value: "font", label: "Font", iconName: "type" },
]

function EmptyBackdrop() {
  return (
    <div
      aria-hidden
      className="absolute inset-0 flex flex-col gap-6 overflow-hidden"
    >
      {["first", "second"].map((row) => (
        <div key={row} className="flex gap-3">
          {Array.from({ length: 6 }, (_, card) => (
            <div key={card} className="flex w-38 shrink-0 flex-col gap-2">
              <div className="h-28 w-full rounded-md bg-surface-2" />
              <div className="h-2.5 w-20 rounded-full bg-surface-2" />
              <div className="h-2 w-13 rounded-full bg-surface-2" />
            </div>
          ))}
        </div>
      ))}
      <div className="absolute inset-0 bg-linear-to-b from-bg-canvas/40 to-bg-canvas to-75%" />
    </div>
  )
}

export function AssetsView({ projectId }: { projectId: string }) {
  const { assets, sections, total, isLoading, isError, retry } =
    useProjectAssets(projectId)
  const [filter, setFilter] = useState<AssetFilter>("all")
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  const [mediaKind, setMediaKind] = useState<AssetUploadKind>("image")

  const visibleSections = getVisibleSections(sections, filter)
  const activeSection = sections.find((section) => section.kind === filter)

  const openAdd = (value: AddableAsset) => {
    if (value === "font") {
      setDialog("font")
      return
    }
    setMediaKind(value)
    setDialog("media")
  }
  const openReference = () => setDialog("reference")
  // A dialog reports its close late, when another one may already be open.
  const closeDialog = (closing: OpenDialog) =>
    setDialog((current) => (current === closing ? null : current))

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[1.75rem] leading-8.5 font-medium tracking-[-0.035rem] text-text-primary">
            Assets
          </h1>
          <p className="text-[0.875rem] leading-5.25 text-text-secondary">
            {total > 0
              ? `${total} ${total === 1 ? "asset" : "assets"}, sorted by type`
              : "Everything your film is made from"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="Dark"
            label="Create reference"
            lead={<Icon name="plus" size={16} />}
            onClick={openReference}
          />
          <ActionMenu
            label="Add asset"
            iconName="upload"
            options={ADD_OPTIONS}
            onSelect={openAdd}
          />
        </div>
      </header>

      {isLoading ? (
        <div
          role="status"
          className="flex flex-1 items-center justify-center gap-2.5 text-[0.875rem] text-text-secondary"
        >
          <Koli state="Working" size={36} />
          Loading your assets
        </div>
      ) : isError ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <p role="alert" className="text-[0.875rem] text-status-danger">
            Your assets didn't load.
          </p>
          <Button variant="Dark" label="Try again" onClick={retry} />
        </div>
      ) : total === 0 ? (
        <div className="relative flex min-h-90 flex-1 items-center justify-center">
          <EmptyBackdrop />
          <EmptyState
            className="relative"
            title="No assets yet"
            body="Add your own files, pick from stock, or save a character, place or voice to reuse."
            icon={<Icon name="images" size={24} />}
            primaryLabel="Add an image"
            secondaryLabel="Create reference"
            onPrimaryAction={() => openAdd("image")}
            onSecondaryAction={openReference}
          />
        </div>
      ) : (
        <>
          <div
            role="group"
            aria-label="Filter assets"
            className="flex flex-wrap gap-2"
          >
            <Chip
              label={`All ${total}`}
              selected={filter === "all"}
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
            />
            {sections.map((section) => (
              <Chip
                key={section.kind}
                label={`${section.label} ${section.items.length}`}
                selected={filter === section.kind}
                aria-pressed={filter === section.kind}
                onClick={() => setFilter(section.kind)}
              />
            ))}
          </div>
          {visibleSections.map((section) => (
            <AssetSectionGrid
              key={section.kind}
              section={section}
              assets={assets}
            />
          ))}
          {visibleSections.length === 0 && activeSection ? (
            <p className="py-10 text-center text-[0.875rem] text-text-secondary">
              Nothing under {activeSection.label} yet.
            </p>
          ) : null}
        </>
      )}

      <AddAssetDialog
        projectId={projectId}
        kind={mediaKind}
        assets={assets}
        open={dialog === "media"}
        onClose={() => closeDialog("media")}
      />
      <FontPickerDialog
        projectId={projectId}
        assets={assets}
        open={dialog === "font"}
        onClose={() => closeDialog("font")}
      />
      <CreateReferenceDialog
        projectId={projectId}
        assets={assets}
        open={dialog === "reference"}
        onClose={() => closeDialog("reference")}
        onAddAsset={openAdd}
      />
    </div>
  )
}
