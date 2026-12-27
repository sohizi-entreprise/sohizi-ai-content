import { Link2 } from "lucide-react"
import { cn } from "../lib/utils"
import { Button } from "../button"
import { isKoliRefType } from "./model"
import {
  KOLI_TYPE_META,
  KoliCard,
  KoliEditableText,
  KoliFieldLabel,
  KoliIdChip,
  KoliMonoChip,
  attr,
  useAttributeEditor,
} from "./parts"
import { KoliRefMention } from "./inline"
import { useKoliRef } from "./ref-context"
import { MonoValue } from "./script-parts"
import type { KoliDirectiveProps } from "./parts"
import type { KoliRefType } from "./model"

function promptForType(id: string): KoliRefType {
  return /^s\d+$/.test(id) ? "shot" : "layer"
}

function PromptRefChip({
  id,
  type,
  label,
}: {
  id: string
  type: KoliRefType
  label?: string
}) {
  const { data, missing } = useKoliRef(id, type)
  const meta = KOLI_TYPE_META[type]
  const IconComponent = meta.icon
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xs py-1 pr-2 pl-1",
        missing ? "bg-status-danger-bg" : "bg-surface-3",
      )}
    >
      {data?.imageUrl ? (
        <img
          src={data.imageUrl}
          alt=""
          className="size-6 rounded-[0.25rem] object-cover"
        />
      ) : (
        <span className="flex size-6 items-center justify-center rounded-[0.25rem] bg-surface-4">
          <IconComponent className={cn("size-3", meta.textClass)} aria-hidden />
        </span>
      )}
      <span
        className={cn(
          "text-[0.8125rem] leading-4.5",
          missing ? "text-status-danger line-through" : "text-text-secondary",
        )}
      >
        {data?.name ?? label ?? id}
      </span>
    </span>
  )
}

export interface KoliPromptReference {
  id: string
  type: KoliRefType
  label?: string
}

const PROMPT_ATTACHED_TYPES = new Set<KoliRefType>([
  "character",
  "location",
  "object",
  "brand",
])

export function promptReferences(
  refs: ReadonlyArray<KoliPromptReference>,
): Array<KoliPromptReference> {
  const seen = new Set<string>()
  return refs.filter((ref) => {
    if (!PROMPT_ATTACHED_TYPES.has(ref.type) || seen.has(ref.id)) return false
    seen.add(ref.id)
    return true
  })
}

export interface KoliPromptProps extends KoliDirectiveProps {
  references?: ReadonlyArray<KoliPromptReference>
  onGenerate?: () => void
  onReset?: () => void
}

export function KoliPrompt({
  attributes,
  references = [],
  onGenerate,
  onReset,
  onAttributeChange,
  children,
  className,
}: KoliPromptProps) {
  const edit = useAttributeEditor(onAttributeChange)
  const type = attr(attributes, "type")
  const target = attr(attributes, "for")
  const attached = promptReferences(references)

  return (
    <KoliCard className={cn("flex w-full flex-col gap-3 p-4", className)}>
      {type || target || onAttributeChange ? (
        <div className="flex items-center gap-2" contentEditable={false}>
          {type || onAttributeChange ? (
            <KoliMonoChip>
              <MonoValue
                value={type}
                onChange={edit("type")}
                placeholder="type"
              />
            </KoliMonoChip>
          ) : null}
          <span className="min-w-px flex-1" />
          {target || onAttributeChange ? (
            <>
              <span className="text-[0.8125rem] leading-4.5 text-text-tertiary">
                for
              </span>
              {onAttributeChange ? (
                <KoliIdChip>
                  <KoliEditableText
                    value={target}
                    onChange={edit("for")}
                    placeholder="s01_l1"
                  />
                </KoliIdChip>
              ) : (
                <KoliRefMention
                  attributes={{ id: target, type: promptForType(target) }}
                  size="sm"
                />
              )}
            </>
          ) : null}
        </div>
      ) : null}
      <div className="rounded-sm border border-border-subtle bg-surface-1 p-3 text-[0.875rem] leading-5.25 text-text-primary [&_p]:m-0">
        {children}
      </div>
      {attached.length > 0 ? (
        <div
          className="flex flex-wrap items-center gap-2"
          contentEditable={false}
        >
          <span className="flex items-center gap-1.5 text-text-tertiary">
            <Link2 className="size-3.5" aria-hidden />
            <KoliFieldLabel className="font-normal">
              References attached
            </KoliFieldLabel>
          </span>
          {attached.map((ref) => (
            <PromptRefChip
              key={ref.id}
              id={ref.id}
              type={ref.type}
              label={ref.label}
            />
          ))}
        </div>
      ) : null}
      {onGenerate ? (
        <div
          className="flex items-center gap-2 border-t border-border-subtle pt-3"
          contentEditable={false}
        >
          <span className="text-[0.8125rem] leading-4.5 text-text-tertiary">
            Edits stay in the document until you run it.
          </span>
          <span className="min-w-px flex-1" />
          {onReset ? (
            <Button variant="Ghost" size="S" onClick={onReset}>
              Reset
            </Button>
          ) : null}
          <Button variant="Fire" size="S" onClick={onGenerate}>
            Generate {type || "media"}
          </Button>
        </div>
      ) : null}
    </KoliCard>
  )
}

export function isPromptReferenceType(value: string): value is KoliRefType {
  return isKoliRefType(value) && PROMPT_ATTACHED_TYPES.has(value)
}
