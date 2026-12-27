import {
  CREDIT_STEP,
  formatCredits,
  formatPrice,
  packSelection,
  packSliderBounds,
} from "@sohizi/account"
import { Button, Icon, Input, Slider, cn } from "@sohizi/ui-v2"
import { useState } from "react"
import { SettingsCard } from "./settings-layout"
import type { BillingSummary, CatalogProduct } from "@sohizi/account"

function packNote({ canManage, plan }: BillingSummary): string {
  if (!canManage) {
    return "Ask an organization owner or admin to manage purchases."
  }
  return plan
    ? "Purchased credits expire 12 months after purchase."
    : "Choose a monthly plan to buy extra credits."
}

export function CreditPack({
  product,
  summary,
  pending,
  onBuy,
}: {
  product: CatalogProduct
  summary: BillingSummary
  pending: boolean
  onBuy: (units: number) => void
}) {
  const [units, setUnits] = useState(String(packSliderBounds(product).min))
  const [editing, setEditing] = useState(false)
  const pack = packSelection(product, units)
  const locked = !summary.canManage || !summary.plan
  const disabled = pending || locked

  return (
    <SettingsCard className="gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Input
          label="Number of credits"
          inputMode="numeric"
          // Commas only while not typing, so the cursor never jumps.
          value={editing || !units ? units : formatCredits(units)}
          disabled={disabled}
          errorText={
            pack.valid
              ? undefined
              : `Choose between ${formatCredits(product.minimumUnits ?? 1)} and ${formatCredits(pack.max)}.`
          }
          wrapperClassName={cn("w-60", locked && "opacity-40")}
          onFocus={() => setEditing(true)}
          onBlur={() => setEditing(false)}
          onChange={(event) => setUnits(event.target.value.replace(/\D/g, ""))}
        />
        <div className="flex flex-col items-end gap-1">
          <p className="text-[0.8125rem] leading-4.5 text-text-secondary">
            One-time total
          </p>
          <p className="text-[2.5rem] leading-11.5 tracking-[-0.025em]">
            {formatPrice(
              pack.selected * (product.unitAmount ?? 0),
              product.currency ?? "usd",
            )}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <Slider
          className={cn("w-full", locked && "opacity-40")}
          label="Number of credits"
          valueText={`${formatCredits(pack.selected)} credits`}
          min={pack.min}
          max={pack.max}
          step={CREDIT_STEP}
          value={pack.selected}
          disabled={disabled}
          onValueChange={(next) => setUnits(String(next))}
        />
        <div className="flex justify-between font-mono text-[0.6875rem] leading-4 text-text-secondary">
          <span>{formatCredits(pack.min)}</span>
          <span>{formatCredits(pack.max)}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <p className="text-[0.8125rem] leading-4.5 text-text-secondary">
          {packNote(summary)}
        </p>
        {summary.canManage ? (
          <Button
            lead={<Icon name="zap" className="fill-current" />}
            label="Buy credits"
            disabled={disabled || !pack.valid}
            onClick={() => onBuy(pack.requested)}
          />
        ) : null}
      </div>
    </SettingsCard>
  )
}
