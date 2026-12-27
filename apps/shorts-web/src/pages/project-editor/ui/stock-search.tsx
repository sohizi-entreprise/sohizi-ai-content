import { useCallback, useMemo, useState } from "react"
import { useInfiniteQuery, useMutation } from "@tanstack/react-query"
import { Chip, SearchField } from "@sohizi/ui-v2"
import {
  STOCK_TYPE_OPTIONS,
  attributionKey,
  getAddedStockKeys,
  getStockFilterOptions,
  getStockSource,
} from "../model/asset-credit"
import { LoadMoreOnScroll } from "./load-more-on-scroll"
import { StockResult } from "./stock-result"
import type {
  HfAsset,
  HfStockFilter,
  HfStockItem,
  HfStockType,
} from "@/shared/api"
import {
  importStockItemMutationOptions,
  searchStockQueryOptions,
} from "@/shared/api"
import { useDebouncedValue } from "@/shared/lib"

const SEARCH_DELAY_MS = 400

export function StockSearch({
  projectId,
  initialType,
  assets,
}: {
  projectId: string
  initialType: HfStockType
  assets: ReadonlyArray<HfAsset>
}) {
  const [type, setType] = useState<HfStockType>(initialType)
  const [filter, setFilter] = useState<HfStockFilter>("all")
  const [text, setText] = useState("")
  const query = useDebouncedValue(text.trim(), SEARCH_DELAY_MS)
  const source = getStockSource(type)

  const filterOptions = getStockFilterOptions(type)

  const search = useInfiniteQuery(
    searchStockQueryOptions(
      type,
      filterOptions.length > 0 ? filter : null,
      query,
    ),
  )
  const addItem = useMutation(importStockItemMutationOptions(projectId))
  const addedKeys = useMemo(() => getAddedStockKeys(assets), [assets])

  const { fetchNextPage } = search
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage])

  const pages = search.data?.pages ?? []
  const items = pages.flatMap((page) => page.items)

  const getMessage = (): string | null => {
    if (!query) return "Type what you're looking for."
    if (search.isLoading) return `Searching ${source.name}`
    if (search.isLoadingError) return search.error.message
    if (pages.some((page) => !page.available)) {
      return `${source.name} isn't set up yet, so it can't be searched.`
    }
    if (items.length === 0 && !search.hasNextPage) {
      return `Nothing found for "${query}". Try other words.`
    }
    return null
  }
  const message = getMessage()

  const getStatus = (item: HfStockItem) => {
    if (addedKeys.has(attributionKey(item.attribution))) return "added"
    return addItem.isPending && addItem.variables.id === item.id
      ? "adding"
      : "idle"
  }

  return (
    <div className="flex flex-col gap-4">
      <search className="flex flex-col gap-3">
        <SearchField
          className="w-full"
          shortcut=""
          aria-label={source.searchPlaceholder}
          placeholder={source.searchPlaceholder}
          maxLength={100}
          value={text}
          autoFocus
          onChange={(event) => setText(event.target.value)}
        />
        <div
          role="group"
          aria-label="Content type"
          className="flex flex-wrap gap-2"
        >
          {STOCK_TYPE_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={option.value === type}
              aria-pressed={option.value === type}
              onClick={() => {
                setType(option.value)
                setFilter("all")
              }}
            />
          ))}
        </div>
        {filterOptions.length > 0 ? (
          <div
            role="group"
            aria-label={type === "video" ? "Video type" : "Image type"}
            className="flex flex-wrap gap-2"
          >
            {filterOptions.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={option.value === filter}
                aria-pressed={option.value === filter}
                onClick={() => setFilter(option.value)}
              />
            ))}
          </div>
        ) : null}
      </search>

      <div className="flex h-95 flex-col overflow-y-auto">
        {message ? (
          <p
            role="status"
            className="m-auto max-w-90 text-center text-[0.875rem] leading-5.25 text-text-secondary"
          >
            {message}
          </p>
        ) : (
          <div className="flex flex-wrap content-start gap-3">
            {items.map((item) => (
              <StockResult
                key={item.id}
                item={item}
                status={getStatus(item)}
                onAdd={() => {
                  if (!addItem.isPending) {
                    addItem.mutate({ type: item.type, id: item.id })
                  }
                }}
              />
            ))}
            {search.hasNextPage && !search.isFetchNextPageError ? (
              <LoadMoreOnScroll
                loading={search.isFetchingNextPage}
                onLoadMore={loadMore}
              />
            ) : null}
          </div>
        )}
      </div>

      <div className="flex min-h-5 items-center justify-between gap-3 text-[0.8125rem] leading-4.5">
        <span role="alert" className="text-status-danger">
          {addItem.error?.message}
        </span>
        <a
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 font-medium text-text-secondary underline-offset-2 hover:text-text-primary hover:underline"
        >
          {source.creditLabel}
        </a>
      </div>
    </div>
  )
}
