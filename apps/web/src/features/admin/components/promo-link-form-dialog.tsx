import { useEffect, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@sohizi/ui/dialog"
import { Button } from "@sohizi/ui/button"
import { Input } from "@sohizi/ui/input"
import { Label } from "@sohizi/ui/label"
import { Switch } from "@sohizi/ui/switch"
import { Textarea } from "@sohizi/ui/textarea"
import {
  createAdminPromoLinkMutationOptions,
  updateAdminPromoLinkMutationOptions,
} from "../query-mutation"
import type { AdminPromoLink, CreatePromoLinkInput } from "../types"
import { getErrorMessage } from "@/lib/errors"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  promoLink?: AdminPromoLink | null
}

type FormState = {
  code: string
  description: string
  credits: string
  maxUses: string
  expiresAt: string
  enabled: boolean
}

const emptyForm: FormState = {
  code: "",
  description: "",
  credits: "500",
  maxUses: "",
  expiresAt: "",
  enabled: true,
}

const toLocalDatetimeInputValue = (iso: string | null): string => {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const offsetMs = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16)
}

export function PromoLinkFormDialog({ open, onOpenChange, promoLink }: Props) {
  const isEdit = Boolean(promoLink)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [error, setError] = useState<string | null>(null)

  const createMutation = useMutation(createAdminPromoLinkMutationOptions())
  const updateMutation = useMutation(updateAdminPromoLinkMutationOptions())

  useEffect(() => {
    if (!open) return
    if (promoLink) {
      setForm({
        code: promoLink.code,
        description: promoLink.description,
        credits: String(promoLink.credits),
        maxUses: promoLink.maxUses != null ? String(promoLink.maxUses) : "",
        expiresAt: toLocalDatetimeInputValue(promoLink.expiresAt),
        enabled: promoLink.enabled,
      })
    } else {
      setForm(emptyForm)
    }
    setError(null)
  }, [open, promoLink])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    const description = form.description.trim()
    if (!description) {
      setError("Description is required")
      return
    }

    const creditsNum = Number(form.credits)
    if (!Number.isInteger(creditsNum) || creditsNum <= 0) {
      setError("Credits must be a positive integer")
      return
    }

    let maxUses: number | null = null
    if (form.maxUses.trim() !== "") {
      const parsedMaxUses = Number(form.maxUses)
      if (!Number.isInteger(parsedMaxUses) || parsedMaxUses <= 0) {
        setError("Max uses must be a positive integer or left empty")
        return
      }
      maxUses = parsedMaxUses
    }

    let expiresAt: string | null = null
    if (form.expiresAt.trim() !== "") {
      const parsedDate = new Date(form.expiresAt)
      if (Number.isNaN(parsedDate.getTime())) {
        setError("Invalid expiration date")
        return
      }
      expiresAt = parsedDate.toISOString()
    }

    try {
      if (isEdit && promoLink) {
        await updateMutation.mutateAsync({
          id: promoLink.id,
          input: {
            description,
            maxUses,
            expiresAt,
            enabled: form.enabled,
          },
        })
      } else {
        const trimmedCode = form.code.trim()
        const payload: CreatePromoLinkInput = {
          ...(trimmedCode ? { code: trimmedCode } : {}),
          description,
          credits: creditsNum,
          maxUses,
          expiresAt,
          enabled: form.enabled,
        }
        await createMutation.mutateAsync(payload)
      }
      onOpenChange(false)
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save promo link"))
    }
  }

  const pending = createMutation.isPending || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit promo link" : "Create promo link"}
          </DialogTitle>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="promo-link-credits">Free credits</Label>
              <Input
                id="promo-link-credits"
                name="credits"
                type="number"
                min={1}
                max={1000000}
                step={1}
                aria-describedby="promo-link-credits-help"
                value={form.credits}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, credits: event.target.value }))
                }
                disabled={isEdit}
                required
              />
              <p
                id="promo-link-credits-help"
                className="text-xs text-muted-foreground"
              >
                Granted to the user&apos;s first organization wallet
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="promo-link-code">Custom code (optional)</Label>
              <Input
                id="promo-link-code"
                name="code"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="promo-link-code-help"
                value={form.code}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, code: event.target.value }))
                }
                placeholder="Auto-generated if empty"
                disabled={isEdit}
              />
              <p
                id="promo-link-code-help"
                className="text-xs text-muted-foreground"
              >
                Letters, numbers, - or _ (min 3 chars)
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="promo-link-description">Description</Label>
            <Textarea
              id="promo-link-description"
              value={form.description}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  description: event.target.value,
                }))
              }
              placeholder="e.g. Early creator beta cohort - 500 free credits"
              rows={3}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="promo-link-max-uses">Max uses (optional)</Label>
              <Input
                id="promo-link-max-uses"
                type="number"
                min={1}
                step={1}
                value={form.maxUses}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, maxUses: event.target.value }))
                }
                placeholder="Unlimited"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="promo-link-expires-at">
                Expires at (optional)
              </Label>
              <Input
                id="promo-link-expires-at"
                type="datetime-local"
                value={form.expiresAt}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    expiresAt: event.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border px-3 py-2">
            <div>
              <Label htmlFor="promo-link-enabled">Enabled</Label>
              <p className="text-xs text-muted-foreground">
                When on, new users can register and claim credits with this link
              </p>
            </div>
            <Switch
              id="promo-link-enabled"
              checked={form.enabled}
              onCheckedChange={(checked) =>
                setForm((prev) => ({ ...prev, enabled: checked }))
              }
            />
          </div>

          {error ? (
            <p
              role="alert"
              aria-live="polite"
              className="text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : isEdit ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
