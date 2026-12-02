import {
  IconAspectRatio,
  IconBook,
  IconBrandYoutube,
  IconCheck,
  IconChevronDown,
  IconListTree,
  IconMoodSmile,
  IconMovie,
  IconPuzzle,
  IconRotate2,
  IconUserSquare,
  IconUsers,
} from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@sohizi/ui/dropdown-menu"
import { getProjectOptionsQueryOptions } from "../query-mutation"
import {
  isAdditionalSettingKey,
  useNewProjectStore,
} from "../store/new-project-store"
import type { IconProps } from "@tabler/icons-react"
import type { ForwardRefExoticComponent, RefAttributes } from "react"
import type { SettingOption } from "../store/new-project-store"
import { cn } from "@/lib/utils"

type SettingIcon = ForwardRefExoticComponent<
  IconProps & RefAttributes<SVGSVGElement>
>

const SETTING_ICONS: Partial<Record<string, SettingIcon>> = {
  format: IconMovie,
  genre: IconPuzzle,
  tone: IconMoodSmile,
  targetAudience: IconUsers,
  primaryPlatform: IconBrandYoutube,
  outlineStructure: IconListTree,
  narrativeStyle: IconBook,
  videoAspectRatio: IconAspectRatio,
  characterStyle: IconUserSquare,
}

const SHORT_PRESET_LABELS: Partial<Record<string, string>> = {
  videoAspectRatio: "Aspect Ratio",
  characterStyle: "Character Style",
  primaryPlatform: "Platform",
  targetAudience: "Audience",
  narrativeStyle: "Narrative",
  outlineStructure: "Structure",
}

const DOT_COLORS: Partial<Record<string, string>> = {
  videoAspectRatio: "bg-primary",
  genre: "bg-violet-400",
  tone: "bg-amber-400",
  characterStyle: "bg-sky-400",
  primaryPlatform: "bg-rose-400",
  targetAudience: "bg-emerald-400",
  narrativeStyle: "bg-indigo-400",
  outlineStructure: "bg-teal-400",
}

export default function NewProjectSettings() {
  const { data } = useQuery(getProjectOptionsQueryOptions("project"))
  const presets = (data?.presets ?? []).filter(
    (preset) => preset.key !== "format",
  )
  const { setAdditionalSetting, clearAdditionalSetting, additionalSettings } =
    useNewProjectStore()

  const selectedCount = presets.reduce((count, preset) => {
    if (isAdditionalSettingKey(preset.key) && additionalSettings[preset.key]) {
      return count + 1
    }
    return count
  }, 0)

  const handleToggle = (key: string, option: SettingOption) => {
    if (!isAdditionalSettingKey(key)) return
    const current = additionalSettings[key]
    if (current?.value === option.value) {
      clearAdditionalSetting(key)
    } else {
      setAdditionalSetting(key, option)
    }
  }

  const handleClearAll = () => {
    for (const preset of presets) {
      if (
        isAdditionalSettingKey(preset.key) &&
        additionalSettings[preset.key]
      ) {
        clearAdditionalSetting(preset.key)
      }
    }
  }

  if (presets.length === 0) {
    return null
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Production presets"
    >
      {presets.map((preset) => {
        const Icon = SETTING_ICONS[preset.key]
        const currentValue = isAdditionalSettingKey(preset.key)
          ? additionalSettings[preset.key]
          : null
        const shortLabel = SHORT_PRESET_LABELS[preset.key] ?? preset.label
        const dotColor = DOT_COLORS[preset.key] ?? "bg-primary"
        const hasIllustrations = preset.options.some(
          (option) =>
            option.illustration.type === "image" &&
            Boolean(option.illustration.url),
        )

        return (
          <DropdownMenu key={preset.id}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={
                  currentValue
                    ? `${preset.label}: ${currentValue.label}`
                    : preset.label
                }
                className={cn(
                  "group relative isolate inline-flex h-8 cursor-pointer items-center gap-1.5 overflow-hidden rounded-full px-3.5 font-mono text-[11px] uppercase tracking-[0.08em] outline-none backdrop-blur-md backdrop-saturate-150 transition-[color,background-color,box-shadow,transform] duration-200 ease-out select-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-px motion-reduce:transition-none",
                  currentValue
                    ? "bg-primary/12 font-semibold text-primary shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.28),0_0_16px_-8px_var(--primary),0_10px_18px_-14px_rgba(0,0,0,0.9)]"
                    : "bg-white/[0.05] text-foreground/80 shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.12),0_10px_18px_-14px_rgba(0,0,0,0.9)] hover:bg-white/[0.08] hover:text-white data-[state=open]:bg-white/[0.08] data-[state=open]:text-white",
                )}
              >
                {/* Corner glints only — the long edges stay a clean hairline, not a dim stroke */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-0 rounded-full p-[0.5px] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]",
                    currentValue
                      ? "bg-[linear-gradient(135deg,rgba(255,255,255,0.45)_0%,transparent_20%,transparent_80%,rgba(255,255,255,0.28)_100%)]"
                      : "bg-[linear-gradient(135deg,rgba(255,255,255,0.4)_0%,transparent_20%,transparent_80%,rgba(255,255,255,0.2)_100%)] opacity-80 group-hover:opacity-100 group-data-[state=open]:opacity-100",
                  )}
                />
                {/* Specular highlight fading off the top, with no hard edge across the middle */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-x-0 top-0 h-3/5 transition-opacity duration-200",
                    currentValue
                      ? "bg-[radial-gradient(120%_100%_at_50%_0%,rgba(255,255,255,0.34),transparent_70%)]"
                      : "bg-[radial-gradient(120%_100%_at_50%_0%,rgba(255,255,255,0.22),transparent_70%)] opacity-80 group-hover:opacity-100 group-data-[state=open]:opacity-100",
                  )}
                />

                {currentValue ? (
                  <span
                    className={cn(
                      "relative size-1.5 shrink-0 rounded-full",
                      dotColor,
                    )}
                    aria-hidden="true"
                  />
                ) : Icon ? (
                  <Icon className="relative size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-white/90 group-data-[state=open]:text-white/90" />
                ) : null}

                <span className="relative max-w-36 truncate [text-shadow:0_1px_1px_rgba(0,0,0,0.35)]">
                  {currentValue ? currentValue.label : shortLabel}
                </span>

                <IconChevronDown
                  className={cn(
                    "relative size-3.5 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none",
                    currentValue
                      ? "text-primary"
                      : "text-muted-foreground/75 group-hover:text-white/90 group-data-[state=open]:text-white/90",
                  )}
                />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="start"
              sideOffset={8}
              className="w-64 overflow-hidden rounded-2xl border-0 bg-[#0c0e14]/80 p-0 shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.16),0_18px_40px_-18px_rgba(0,0,0,0.9)] backdrop-blur-xl backdrop-saturate-150"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-2xl p-[0.5px] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)] bg-[linear-gradient(135deg,rgba(255,255,255,0.45)_0%,transparent_18%,transparent_82%,rgba(255,255,255,0.22)_100%)]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-[radial-gradient(80%_100%_at_50%_0%,rgba(255,255,255,0.12),transparent_72%)]"
              />

              <div className="relative flex items-center justify-between gap-3 px-3 pt-2.5 pb-2">
                <DropdownMenuLabel className="flex min-w-0 items-center gap-2 p-0 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55">
                  {Icon ? (
                    <Icon className="size-3.5 shrink-0 text-white/70" />
                  ) : null}
                  <span className="truncate">{preset.label}</span>
                </DropdownMenuLabel>

                {currentValue && isAdditionalSettingKey(preset.key) ? (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation()
                      clearAdditionalSetting(preset.key)
                    }}
                    className="shrink-0 cursor-pointer rounded-full px-1.5 font-mono text-[10px] uppercase tracking-wider text-white/45 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Clear
                  </button>
                ) : null}
              </div>

              <DropdownMenuSeparator className="mx-3 my-0 bg-white/10" />

              <div className="max-h-[min(16rem,calc(var(--radix-dropdown-menu-content-available-height,16rem)-3.25rem))] overflow-y-auto overscroll-y-contain p-1.5 scrollbar-thin">
                {preset.options.map((option) => {
                  const isSelected = option.value === currentValue?.value
                  const illustrationUrl =
                    option.illustration.type === "image"
                      ? option.illustration.url
                      : null

                  return (
                    <DropdownMenuItem
                      key={option.value}
                      onSelect={() =>
                        handleToggle(preset.key, {
                          label: option.label,
                          value: option.value,
                        })
                      }
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 font-mono text-xs transition-colors focus-visible:ring-2 focus-visible:ring-primary/70",
                        isSelected
                          ? "bg-primary/12 font-medium text-primary focus:bg-primary/16 focus:text-primary"
                          : "text-foreground/85 focus:bg-white/[0.06] focus:text-white",
                      )}
                    >
                      {hasIllustrations ? (
                        illustrationUrl ? (
                          <img
                            src={illustrationUrl}
                            alt=""
                            width={28}
                            height={28}
                            loading="lazy"
                            decoding="async"
                            className="size-7 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="size-7 shrink-0 rounded-md bg-white/[0.06]"
                          />
                        )
                      ) : null}
                      <span className="min-w-0 flex-1 truncate">
                        {option.label}
                      </span>
                      <span className="flex size-3.5 shrink-0 items-center justify-center">
                        {isSelected ? (
                          <IconCheck className="size-3.5 text-primary" />
                        ) : null}
                      </span>
                    </DropdownMenuItem>
                  )
                })}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      })}

      {selectedCount > 1 ? (
        <button
          type="button"
          onClick={handleClearAll}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-white"
          title="Reset all presets"
        >
          <IconRotate2 className="size-3.5" />
          <span>Reset</span>
        </button>
      ) : null}
    </div>
  )
}
