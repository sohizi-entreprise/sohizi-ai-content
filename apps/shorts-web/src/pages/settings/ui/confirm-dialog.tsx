import { Button, Dialog } from "@sohizi/ui-v2"

export type ConfirmDetail = { title: string; text: string }

export function ConfirmDialog({
  open,
  title,
  description,
  details,
  dismissLabel,
  confirmLabel,
  confirmVariant,
  onDismiss,
  onConfirm,
}: {
  open: boolean
  title: string
  description: string
  details: ReadonlyArray<ConfirmDetail>
  dismissLabel: string
  confirmLabel: string
  confirmVariant: "Light" | "Danger"
  onDismiss: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog
      open={open}
      title={title}
      description={description}
      className="max-w-110"
      onOpenChange={(next) => {
        if (!next) onDismiss()
      }}
    >
      <div className="flex flex-col gap-6 pt-1">
        <dl className="flex flex-col gap-4 rounded-md border border-border-subtle bg-surface-2 p-4 text-[0.875rem]">
          {details.map((detail) => (
            <div key={detail.title} className="flex flex-col gap-1">
              <dt className="leading-5 font-medium">{detail.title}</dt>
              <dd className="leading-5.25 text-text-secondary">
                {detail.text}
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="Ghost" label={dismissLabel} onClick={onDismiss} />
          <Button
            variant={confirmVariant}
            label={confirmLabel}
            onClick={onConfirm}
          />
        </div>
      </div>
    </Dialog>
  )
}
