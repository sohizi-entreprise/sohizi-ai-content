import { useCallback, useMemo, useState } from "react"
import {
  KoliRefResolverProvider,
  MessageResponse,
  collectKoliDefinitions,
  createKoliMarkdownSpecimen,
  koliMarkdownSpecimenDocument,
} from "@sohizi/ui-v2"
import { Section } from "./design-system-section"
import type { KoliMarkdownSpecimen, KoliRefResolver } from "@sohizi/ui-v2"
import { KoliMarkdownEditor } from "@/features/koli-markdown-editor"

const specimen = createKoliMarkdownSpecimen()
const specimenDocument = koliMarkdownSpecimenDocument(specimen)
const mockRefs = collectKoliDefinitions(specimenDocument)

function MarkdownSource({ markdown }: { markdown: string }) {
  return (
    <pre className="min-w-0 overflow-x-auto rounded-md border border-border-subtle bg-surface-2 p-4 font-mono text-[0.75rem] leading-5 whitespace-pre-wrap text-text-secondary">
      {markdown}
    </pre>
  )
}

function SpecimenRow({ item }: { item: KoliMarkdownSpecimen }) {
  return (
    <div className="flex flex-col gap-3 border-t border-border-subtle pt-6 first:border-t-0 first:pt-0">
      <h3 className="text-[0.875rem] leading-5 font-medium text-text-primary">
        {item.title}
      </h3>
      <div className="grid grid-cols-2 gap-6">
        <MarkdownSource markdown={item.markdown} />
        <div className="min-w-0">
          <MessageResponse mode="static">{item.markdown}</MessageResponse>
        </div>
      </div>
    </div>
  )
}

function LiveEditor() {
  const [markdown, setMarkdown] = useState(specimenDocument)
  return (
    <div className="grid grid-cols-2 gap-6">
      <div className="min-w-0 rounded-md border border-border-subtle bg-bg-canvas p-6">
        <KoliMarkdownEditor
          markdown={specimenDocument}
          onMarkdownChange={setMarkdown}
          className="[&_.tiptap]:outline-none"
        />
      </div>
      <div className="max-h-[60rem] min-w-0 overflow-y-auto">
        <MarkdownSource markdown={markdown} />
      </div>
    </div>
  )
}

export function KoliMarkdownSections() {
  const refsByKey = useMemo(() => {
    const map = new Map<string, (typeof mockRefs)[number]>()
    for (const ref of mockRefs) {
      map.set(ref.slug, ref)
      map.set(ref.id, ref)
    }
    return map
  }, [])
  const resolve = useCallback<KoliRefResolver>(
    (key, type) => {
      const ref = refsByKey.get(key)
      return ref && (!type || ref.type === type) ? ref : null
    },
    [refsByKey],
  )

  return (
    <KoliRefResolverProvider resolve={resolve}>
      {specimen.map((group) => (
        <Section
          key={group.id}
          title={`Koli markdown · ${group.title}`}
          subtitle={group.subtitle}
        >
          {group.items.map((item) => (
            <SpecimenRow key={item.id} item={item} />
          ))}
        </Section>
      ))}
      <Section
        title="Koli markdown · Editor"
        subtitle="Every component in the Tiptap editor. Labels, attributes and body text are editable; the markdown on the right is what gets saved."
      >
        <LiveEditor />
      </Section>
    </KoliRefResolverProvider>
  )
}
