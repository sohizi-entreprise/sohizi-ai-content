import { useCallback, useMemo, useState } from "react"
import { useInfiniteQuery, useMutation } from "@tanstack/react-query"
import { Button, Dialog, SearchField } from "@sohizi/ui-v2"
import { FontSample } from "./font-sample"
import { LoadMoreOnScroll } from "./load-more-on-scroll"
import type { HfAsset, HfFontListItem } from "@/shared/api"
import {
  addProjectFontMutationOptions,
  searchFontsQueryOptions,
} from "@/shared/api"
import { useDebouncedValue } from "@/shared/lib"

const SEARCH_DELAY_MS = 250

type FontPickerProps = {
  projectId: string
  assets: ReadonlyArray<HfAsset>
}

function describeFont(font: HfFontListItem): string {
  const styles = `${font.styleCount} ${font.styleCount === 1 ? "style" : "styles"}`
  if (!font.category) return styles
  const category = font.category.replace(/-/g, " ")
  return `${category.charAt(0).toUpperCase()}${category.slice(1)}, ${styles}`
}

function FontRow({
  font,
  status,
  disabled,
  onAdd,
}: {
  font: HfFontListItem
  status: "idle" | "adding" | "added"
  disabled: boolean
  onAdd: () => void
}) {
  const label = { idle: "Add", adding: "Adding", added: "Added" }[status]
  return (
    <li className="flex items-center gap-4 py-3 pr-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <FontSample
          url={font.previewUrl}
          text={font.family}
          className="truncate text-[1.5rem] leading-8 text-text-primary"
        />
        <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
          {describeFont(font)}
        </span>
      </div>
      <Button
        variant="Dark"
        size="S"
        label={label}
        aria-label={`${label} ${font.family}`}
        disabled={disabled || status !== "idle"}
        onClick={onAdd}
      />
    </li>
  )
}

function FontPickerContent({ projectId, assets }: FontPickerProps) {
  const [text, setText] = useState("")
  const query = useDebouncedValue(text.trim(), SEARCH_DELAY_MS)
  const search = useInfiniteQuery(searchFontsQueryOptions(query))
  const addFont = useMutation(addProjectFontMutationOptions(projectId))

  const addedFamilies = useMemo(
    () => new Set(assets.map((asset) => asset.metadata.fontFamily)),
    [assets],
  )
  const { fetchNextPage } = search
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage])

  const pages = search.data?.pages ?? []
  const fonts = pages.flatMap((page) => page.fonts)

  const getMessage = (): string | null => {
    if (search.isLoading) return "Loading fonts"
    if (search.isLoadingError) return search.error.message
    if (pages.some((page) => !page.available)) {
      return "Google Fonts isn't set up yet."
    }
    return fonts.length === 0 ? `No font is called "${query}".` : null
  }
  const message = getMessage()

  const getStatus = (family: string) => {
    if (addedFamilies.has(family)) return "added"
    return addFont.isPending && addFont.variables === family ? "adding" : "idle"
  }

  return (
    <div className="flex flex-col gap-4">
      <search>
        <SearchField
          className="w-full"
          shortcut=""
          aria-label="Search fonts by name"
          placeholder="Search fonts by name"
          maxLength={100}
          autoCorrect="off"
          spellCheck={false}
          value={text}
          data-autofocus
          onChange={(event) => setText(event.target.value)}
        />
      </search>
      <div className="flex h-105 flex-col overflow-y-auto">
        {message ? (
          <p
            role="status"
            className="m-auto text-[0.875rem] text-text-secondary"
          >
            {message}
          </p>
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-border-subtle">
              {fonts.map((font) => (
                <FontRow
                  key={font.family}
                  font={font}
                  status={getStatus(font.family)}
                  disabled={addFont.isPending}
                  onAdd={() => addFont.mutate(font.family)}
                />
              ))}
            </ul>
            {search.hasNextPage && !search.isFetchNextPageError ? (
              <LoadMoreOnScroll
                loading={search.isFetchingNextPage}
                onLoadMore={loadMore}
              />
            ) : null}
          </>
        )}
      </div>
      {addFont.error ? (
        <p role="alert" className="text-[0.8125rem] text-status-danger">
          {addFont.error.message}
        </p>
      ) : null}
    </div>
  )
}

export function FontPickerDialog({
  open,
  onClose,
  ...props
}: FontPickerProps & { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title="Add a font"
      description="From Google Fonts"
      className="max-w-140"
    >
      {open ? <FontPickerContent {...props} /> : null}
    </Dialog>
  )
}
