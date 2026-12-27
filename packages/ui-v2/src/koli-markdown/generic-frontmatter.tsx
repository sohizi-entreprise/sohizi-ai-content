import { cn } from "../lib/utils"
import { humanizeEnum } from "./directive-grammar"
import { KoliCard, KoliEditableText } from "./parts"

export type KoliFrontmatterVariant = "generic" | "brief"

export interface KoliGenericFrontmatterProps {
  data: Record<string, unknown>
  /** Called with a YAML path, e.g. ["look", "contrast"]. */
  onFieldChange?: (path: Array<string>, value: string) => void
  className?: string
}

const HIDDEN_KEYS = new Set(["front_type", "title"])

export function koliFrontmatterVariant(
  data: Record<string, unknown>,
): KoliFrontmatterVariant {
  const frontType = data.front_type
  if (frontType === "generic") return "generic"
  if (
    frontType === undefined ||
    frontType === null ||
    frontType === "" ||
    frontType === "brief"
  ) {
    return "brief"
  }
  return "generic"
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function isScalar(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
}

function scalarText(value: unknown): string {
  if (value === undefined || value === null) return ""
  if (typeof value === "boolean") return value ? "true" : "false"
  return String(value)
}

function ScalarValue({
  path,
  value,
  onFieldChange,
  className,
}: {
  path: Array<string>
  value: unknown
  onFieldChange?: KoliGenericFrontmatterProps["onFieldChange"]
  className?: string
}) {
  const text = scalarText(value)
  if (!onFieldChange) {
    if (!text) return null
    return <span className={className}>{text}</span>
  }
  return (
    <KoliEditableText
      value={text}
      onChange={(next) => onFieldChange(path, next)}
      placeholder={path[path.length - 1]}
      block
      className={className}
      aria-label={humanizeEnum(path[path.length - 1])}
    />
  )
}

function FrontmatterValue({
  path,
  value,
  onFieldChange,
}: {
  path: Array<string>
  value: unknown
  onFieldChange?: KoliGenericFrontmatterProps["onFieldChange"]
}) {
  if (isScalar(value)) {
    return (
      <ScalarValue
        path={path}
        value={value}
        onFieldChange={onFieldChange}
        className="min-w-0 text-[0.875rem] leading-5.25 text-text-primary"
      />
    )
  }

  if (Array.isArray(value)) {
    if (value.every(isScalar)) {
      const text = value.map(scalarText).filter(Boolean).join(", ")
      if (!text && !onFieldChange) return null
      return (
        <span className="min-w-0 text-[0.875rem] leading-5.25 text-text-primary">
          {text}
        </span>
      )
    }
    return (
      <div className="flex min-w-0 flex-col gap-2">
        {value.map((item, index) => (
          <FrontmatterValue
            key={index}
            path={[...path, String(index)]}
            value={item}
            onFieldChange={onFieldChange}
          />
        ))}
      </div>
    )
  }

  if (isPlainObject(value)) {
    return (
      <FrontmatterFields
        data={value}
        path={path}
        onFieldChange={onFieldChange}
      />
    )
  }

  return (
    <span className="min-w-0 text-[0.875rem] leading-5.25 text-text-primary">
      {String(value)}
    </span>
  )
}

function FrontmatterFields({
  data,
  path,
  onFieldChange,
}: {
  data: Record<string, unknown>
  path: Array<string>
  onFieldChange?: KoliGenericFrontmatterProps["onFieldChange"]
}) {
  const entries = Object.entries(data).filter(([key, value]) => {
    if (path.length === 0 && HIDDEN_KEYS.has(key)) return false
    if (onFieldChange) return true
    if (isScalar(value)) return Boolean(scalarText(value))
    if (Array.isArray(value)) return value.length > 0
    if (isPlainObject(value)) return Object.keys(value).length > 0
    return value !== undefined && value !== null
  })

  if (entries.length === 0) return null

  return (
    <dl className="m-0 flex w-full flex-col">
      {entries.map(([key, value], index) => (
        <div
          key={key}
          className={cn(
            "flex items-start gap-4 py-2.5 text-[0.875rem] leading-5.25",
            index > 0 && "border-t border-border-subtle",
          )}
        >
          <dt className="w-40 shrink-0 text-text-tertiary">
            {humanizeEnum(key)}
          </dt>
          <dd className="m-0 min-w-0 flex-1">
            <FrontmatterValue
              path={[...path, key]}
              value={value}
              onFieldChange={onFieldChange}
            />
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function KoliGenericFrontmatter({
  data,
  onFieldChange,
  className,
}: KoliGenericFrontmatterProps) {
  const title = scalarText(data.title)

  return (
    <KoliCard className={cn("flex w-full flex-col gap-3 p-5", className)}>
      {title || onFieldChange ? (
        <ScalarValue
          path={["title"]}
          value={data.title}
          onFieldChange={onFieldChange}
          className="text-[1.75rem] leading-8.5 tracking-[-0.02em] text-text-primary"
        />
      ) : null}
      <FrontmatterFields data={data} path={[]} onFieldChange={onFieldChange} />
    </KoliCard>
  )
}
