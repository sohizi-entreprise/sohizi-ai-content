import { useEffect, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@sohizi/ui/dialog"
import { Button } from "@sohizi/ui/button"
import { Input } from "@sohizi/ui/input"
import { Label } from "@sohizi/ui/label"
import { Textarea } from "@sohizi/ui/textarea"
import { grantAdminCreditsMutationOptions } from "../query-mutation"
import type { AdminCreditPoolType, AdminCreditTargetType } from "../types"
import { getErrorMessage } from "@/lib/errors"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTarget?: {
    targetType: AdminCreditTargetType
    targetValue: string
  } | null
}

type FormState = {
  targetType: AdminCreditTargetType
  targetValue: string
  creditType: AdminCreditPoolType
  amount: string
  reason: string
}

const defaultForm: FormState = {
  targetType: "email",
  targetValue: "",
  creditType: "payg",
  amount: "500",
  reason: "",
}

const TARGET_LABELS: Record<
  AdminCreditTargetType,
  { label: string; placeholder: string; help: string }
> = {
  email: {
    label: "User email",
    placeholder: "user@example.com",
    help: "Credits will be added to this user's primary organization wallet.",
  },
  userId: {
    label: "User ID",
    placeholder: "e.g. usr_... or UUID",
    help: "Credits will be added to this user's primary organization wallet.",
  },
  organizationId: {
    label: "Organization ID",
    placeholder: "e.g. org_... or UUID",
    help: "Credits will be added directly to this organization's wallet.",
  },
}

export function GrantCreditsDialog({
  open,
  onOpenChange,
  initialTarget,
}: Props) {
  const [form, setForm] = useState<FormState>(defaultForm)
  const [error, setError] = useState<string | null>(null)

  const grantMutation = useMutation(grantAdminCreditsMutationOptions())

  useEffect(() => {
    if (!open) return
    setForm({
      ...defaultForm,
      ...(initialTarget
        ? {
            targetType: initialTarget.targetType,
            targetValue: initialTarget.targetValue,
          }
        : {}),
    })
    setError(null)
  }, [open, initialTarget])

  const handleTargetBlur = () => {
    const trimmed = form.targetValue.trim()
    if (!trimmed) return
    if (form.targetType === "email" && !trimmed.includes("@")) {
      setError("Please enter a valid email address")
    }
  }

  const handleAmountBlur = () => {
    if (!form.amount.trim()) return
    const amountNum = Number(form.amount)
    if (!Number.isInteger(amountNum) || amountNum <= 0) {
      setError("Amount must be a positive whole number")
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)

    const targetValue = form.targetValue.trim()
    if (!targetValue) {
      setError(`${TARGET_LABELS[form.targetType].label} is required`)
      return
    }

    if (form.targetType === "email" && !targetValue.includes("@")) {
      setError("Please enter a valid email address")
      return
    }

    const amountNum = Number(form.amount)
    if (!Number.isInteger(amountNum) || amountNum <= 0) {
      setError("Amount must be a positive whole number")
      return
    }

    try {
      const response = await grantMutation.mutateAsync({
        targetType: form.targetType,
        targetValue,
        creditType: form.creditType,
        amount: amountNum,
        ...(form.reason.trim() ? { reason: form.reason.trim() } : {}),
      })
      toast.success(
        `Added ${response.grantedAmount.toLocaleString()} ${response.creditType === "payg" ? "PAYG" : "balance"} credits to ${response.organizationName}`,
        {
          description: `New total: ${response.balance.toLocaleString()} credits (Balance: ${response.subscriptionBalance.toLocaleString()} · PAYG: ${response.paygBalance.toLocaleString()})`,
        },
      )
      onOpenChange(false)
    } catch (err) {
      const message = getErrorMessage(err, "Failed to grant credits")
      setError(message)
      toast.error(message)
    }
  }

  const targetMeta = TARGET_LABELS[form.targetType]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add credits to organization</DialogTitle>
          <DialogDescription>
            Grant balance or pay-as-you-go credits by user email, user ID, or
            organization ID.
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <fieldset className="space-y-2 rounded-lg border p-3">
            <legend className="px-1 text-xs font-medium text-muted-foreground">
              Identify recipient by
            </legend>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <input
                  id="grant-target-email"
                  type="radio"
                  name="targetType"
                  value="email"
                  checked={form.targetType === "email"}
                  onChange={() => {
                    setForm((prev) => ({ ...prev, targetType: "email" }))
                    if (error) setError(null)
                  }}
                  className="accent-primary"
                />
                <Label
                  htmlFor="grant-target-email"
                  className="cursor-pointer text-sm font-normal"
                >
                  User email
                </Label>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  id="grant-target-user-id"
                  type="radio"
                  name="targetType"
                  value="userId"
                  checked={form.targetType === "userId"}
                  onChange={() => {
                    setForm((prev) => ({ ...prev, targetType: "userId" }))
                    if (error) setError(null)
                  }}
                  className="accent-primary"
                />
                <Label
                  htmlFor="grant-target-user-id"
                  className="cursor-pointer text-sm font-normal"
                >
                  User ID
                </Label>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  id="grant-target-org-id"
                  type="radio"
                  name="targetType"
                  value="organizationId"
                  checked={form.targetType === "organizationId"}
                  onChange={() => {
                    setForm((prev) => ({
                      ...prev,
                      targetType: "organizationId",
                    }))
                    if (error) setError(null)
                  }}
                  className="accent-primary"
                />
                <Label
                  htmlFor="grant-target-org-id"
                  className="cursor-pointer text-sm font-normal"
                >
                  Organization ID
                </Label>
              </div>
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="grant-credits-target">{targetMeta.label}</Label>
            <Input
              id="grant-credits-target"
              name="targetValue"
              type={form.targetType === "email" ? "email" : "text"}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby="grant-credits-target-help"
              aria-invalid={error ? true : undefined}
              value={form.targetValue}
              onChange={(event) => {
                setForm((prev) => ({
                  ...prev,
                  targetValue: event.target.value,
                }))
                if (error) setError(null)
              }}
              onBlur={handleTargetBlur}
              placeholder={targetMeta.placeholder}
              required
            />
            <p
              id="grant-credits-target-help"
              className="text-xs text-muted-foreground"
            >
              {targetMeta.help}
            </p>
          </div>

          <fieldset className="space-y-2 rounded-lg border p-3">
            <legend className="px-1 text-xs font-medium text-muted-foreground">
              Credit pool
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex items-start gap-2 rounded-md border p-2.5">
                <input
                  id="grant-pool-payg"
                  type="radio"
                  name="creditType"
                  value="payg"
                  checked={form.creditType === "payg"}
                  onChange={() => {
                    setForm((prev) => ({ ...prev, creditType: "payg" }))
                    if (error) setError(null)
                  }}
                  className="mt-0.5 accent-primary"
                />
                <Label
                  htmlFor="grant-pool-payg"
                  className="cursor-pointer space-y-0.5 font-normal"
                >
                  <span className="block text-sm font-medium">
                    Pay-as-you-go (PAYG)
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Adds to payg_balance without changing the expiration date.
                  </span>
                </Label>
              </div>

              <div className="flex items-start gap-2 rounded-md border p-2.5">
                <input
                  id="grant-pool-balance"
                  type="radio"
                  name="creditType"
                  value="balance"
                  checked={form.creditType === "balance"}
                  onChange={() => {
                    setForm((prev) => ({ ...prev, creditType: "balance" }))
                    if (error) setError(null)
                  }}
                  className="mt-0.5 accent-primary"
                />
                <Label
                  htmlFor="grant-pool-balance"
                  className="cursor-pointer space-y-0.5 font-normal"
                >
                  <span className="block text-sm font-medium">
                    Balance (Subscription / Top-up)
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Adds to balance (spent first before PAYG credits).
                  </span>
                </Label>
              </div>
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="grant-credits-amount">Credits amount</Label>
            <Input
              id="grant-credits-amount"
              name="amount"
              type="number"
              min={1}
              max={100000000}
              step={1}
              aria-describedby="grant-credits-amount-help"
              value={form.amount}
              onChange={(event) => {
                setForm((prev) => ({ ...prev, amount: event.target.value }))
                if (error) setError(null)
              }}
              onBlur={handleAmountBlur}
              required
            />
            <p
              id="grant-credits-amount-help"
              className="text-xs text-muted-foreground"
            >
              Positive integer number of credits to add.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="grant-credits-reason">Reason (optional)</Label>
            <Textarea
              id="grant-credits-reason"
              name="reason"
              value={form.reason}
              onChange={(event) => {
                setForm((prev) => ({ ...prev, reason: event.target.value }))
                if (error) setError(null)
              }}
              placeholder="e.g. Customer support compensation or manual top-up"
              rows={2}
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
            <Button type="submit" disabled={grantMutation.isPending}>
              {grantMutation.isPending ? "Adding credits…" : "Add credits"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
