import { useState } from "react"
import { Button } from "@sohizi/ui/button"
import { Badge } from "@sohizi/ui/badge"
import { Card, CardContent } from "@sohizi/ui/card"
import { CheckCircle2, Wallet } from "lucide-react"
import { Input } from "@sohizi/ui/input"
import { Slider } from "@sohizi/ui/slider"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@sohizi/ui/dialog"
import { IconCoins } from "@tabler/icons-react"
import {
  CREDIT_STEP,
  comparePlan,
  formatCredits,
  formatDate,
  formatPrice,
  listPacks,
  listPlans,
  packSelection,
  packSliderBounds,
  useBilling,
} from "@sohizi/account"
import { BillingCreditsSummary } from "./billing-summary"
import type { CatalogProduct } from "@sohizi/account"
import { cn } from "@/lib/utils"

function PaygPackCard({
  product,
  pending,
  canBuy,
  onBuy,
}: {
  product: CatalogProduct
  pending: boolean
  canBuy: boolean
  onBuy: (units: number) => void
}) {
  const { min } = packSliderBounds(product)
  const [units, setUnits] = useState(String(min))
  const { max, requested, valid, selected } = packSelection(product, units)
  const currency = product.currency ?? "usd"
  const unitAmount = product.unitAmount ?? 0

  return (
    <Card className="border-none bg-white/5! transition-colors">
      <CardContent className="space-y-4">
        <div className="space-y-1">
          <h3 className="flex items-center gap-1.5 font-semibold tracking-tight text-primary">
            {product.name}
          </h3>
          <p className="text-sm text-muted-foreground">
            Purchased credits expire{" "}
            <span className="font-medium text-foreground">12 months</span> after
            purchase.
          </p>
        </div>
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-medium">
              {formatCredits(selected)} credits
            </p>
            <p className="text-3xl font-semibold tracking-tight">
              {formatPrice(selected * unitAmount, currency)}
            </p>
          </div>
          <Input
            type="number"
            min={product.minimumUnits ?? 1}
            max={max}
            step={1}
            value={units}
            disabled={pending || !canBuy}
            aria-label="Number of credits"
            onChange={(event) => setUnits(event.target.value)}
          />
          <Slider
            min={min}
            max={max}
            step={CREDIT_STEP}
            value={[selected]}
            disabled={pending || !canBuy}
            onValueChange={([next]) => {
              setUnits(String(next))
            }}
            className="**:data-[slot=slider-track]:bg-background"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{formatCredits(min)}</span>
            <span>{formatCredits(max)}</span>
          </div>
        </div>
        {canBuy ? (
          <Button
            className="w-full cursor-pointer rounded-full transition-transform duration-200 hover:scale-102 font-semibold"
            disabled={pending || !valid}
            onClick={() => onBuy(requested)}
          >
            <IconCoins className="size-4" />
            Buy credits
          </Button>
        ) : null}
      </CardContent>
    </Card>
  )
}

export function AccountBillingPage() {
  const {
    organizationId,
    summary,
    products,
    loading,
    pending,
    error,
    notice,
    choosePlan,
    buyPack,
    openPortal,
    cancelPlan,
    resumePlan,
  } = useBilling({ app: "web" })
  const [downgradeProduct, setDowngradeProduct] =
    useState<CatalogProduct | null>(null)
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)

  if (!organizationId)
    return (
      <p className="text-sm text-muted-foreground">
        Select an organization to manage billing.
      </p>
    )

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden bg-white/5! border-none">
        <CardContent className="space-y-6">
          {loading && !summary ? (
            <p className="text-sm text-muted-foreground">Loading billing…</p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}
          {notice ? (
            <p
              role="status"
              className="rounded-xl bg-primary/10 px-3 py-2 text-sm text-foreground/80"
            >
              {notice}
            </p>
          ) : null}
          {summary ? (
            <>
              <BillingCreditsSummary
                summary={summary}
                action={
                  summary.canManage ? (
                    <Button
                      variant="outline"
                      disabled={!!pending || !summary.plan}
                      onClick={() => void openPortal()}
                      className="cursor-pointer rounded-full border-white/20! transition-transform duration-200 hover:scale-105"
                    >
                      <Wallet className="size-4" />
                      View payment details
                    </Button>
                  ) : null
                }
              />

              {!summary.canManage ? (
                <p className="border-t border-white/10 pt-5 text-sm text-muted-foreground">
                  Ask an organization owner or admin to manage purchases.
                </p>
              ) : summary.plan ? (
                <div className="flex flex-wrap gap-2 border-t border-white/10 pt-5">
                  {summary.plan.cancelAtPeriodEnd ? (
                    <Button
                      disabled={!!pending}
                      onClick={() => void resumePlan()}
                      className="cursor-pointer rounded-full transition-transform duration-200 hover:scale-105"
                    >
                      Resume subscription
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      disabled={!!pending}
                      onClick={() => setCancelDialogOpen(true)}
                      className="cursor-pointer rounded-full border-white/20! transition-transform duration-200 hover:scale-105"
                    >
                      Cancel at period end
                    </Button>
                  )}
                </div>
              ) : null}
            </>
          ) : null}
        </CardContent>
      </Card>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight">Monthly plans</h2>
        <p className="text-sm text-muted-foreground">
          Upgrades charge the full new plan price, add its full credits to your
          remaining included credits, and start a new monthly billing period
          after payment. Downgrades take effect at the next renewal.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          {listPlans(products).map((product) => {
            const { isCurrent, isUpgrade, isDowngrade, isSameTier } =
              comparePlan(product, products, summary)
            return (
              <Card
                key={product.id}
                className={cn(
                  "relative transition-colors border border-white/10!",
                  isCurrent ? "bg-white/5!" : "bg-primary/10",
                )}
              >
                {isCurrent ? (
                  <Badge className="absolute right-4 top-4 gap-1 rounded-full">
                    <CheckCircle2 className="size-3" />
                    Current
                  </Badge>
                ) : null}
                <CardContent className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="font-semibold tracking-tight">
                      {product.name}
                    </h3>
                    {product.description ? (
                      <p className="text-sm text-muted-foreground">
                        {product.description}
                      </p>
                    ) : null}
                  </div>
                  <p className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold tracking-tight">
                      {formatPrice(product.priceAmount!, product.currency!)}
                    </span>
                    <span className="text-sm font-normal text-muted-foreground">
                      / month
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
                    <IconCoins className="size-4" />
                    {formatCredits(product.credits!)} credits each month
                  </p>
                  {isUpgrade ? (
                    <p className="text-xs leading-5 text-muted-foreground">
                      The full new plan price is billed now. Add{" "}
                      {formatCredits(product.credits!)} credits and reset
                      renewal after payment. Your final total is calculated at
                      checkout.
                    </p>
                  ) : isDowngrade ? (
                    <p className="text-xs leading-5 text-muted-foreground">
                      Starts at your next renewal.
                    </p>
                  ) : null}
                  {summary?.canManage ? (
                    <Button
                      className={cn(
                        "w-full cursor-pointer rounded-full transition-transform duration-200 hover:scale-105",
                        isCurrent && "border-white/20!",
                      )}
                      variant={isCurrent ? "outline" : "default"}
                      disabled={
                        !!pending ||
                        !!summary.plan?.pendingProductId ||
                        isCurrent ||
                        isSameTier
                      }
                      onClick={() => {
                        if (isDowngrade) {
                          setDowngradeProduct(product)
                          return
                        }
                        void choosePlan(product.id)
                      }}
                    >
                      {isCurrent
                        ? "Current plan"
                        : summary.plan
                          ? isUpgrade
                            ? "Upgrade now"
                            : isDowngrade
                              ? "Schedule downgrade"
                              : "Change plan"
                          : "Subscribe"}
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight">Extra credits</h2>
        <p className="text-sm text-muted-foreground">
          Credit packs are{" "}
          <span className="text-foreground font-medium">
            available with a paid plan
          </span>
          . Each new purchase extends the expiration of all your purchased
          credits to 12 months from the purchase date.
        </p>
        <div>
          {listPacks(products).map((product) => (
            <PaygPackCard
              key={product.id}
              product={product}
              pending={!!pending || !summary?.plan}
              canBuy={!!summary?.canManage}
              onBuy={(units) => void buyPack(product.id, units)}
            />
          ))}
        </div>
      </section>

      <Dialog
        open={!!downgradeProduct}
        onOpenChange={(open) => {
          if (!open) setDowngradeProduct(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm plan downgrade</DialogTitle>
            <DialogDescription>
              Switch to {downgradeProduct?.name} on{" "}
              {formatDate(summary?.plan?.periodEnd ?? null)}?
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            <div>
              <p className="font-medium">Until renewal</p>
              <p className="text-muted-foreground">
                Your current plan and credits stay the same. Nothing is charged
                today.
              </p>
            </div>
            <div>
              <p className="font-medium">At renewal</p>
              <p className="text-muted-foreground">
                Unused included credits expire. You’ll be charged{" "}
                {downgradeProduct?.priceAmount != null &&
                downgradeProduct.currency
                  ? formatPrice(
                      downgradeProduct.priceAmount,
                      downgradeProduct.currency,
                    )
                  : "the new plan price"}{" "}
                and receive{" "}
                {downgradeProduct?.credits != null
                  ? formatCredits(downgradeProduct.credits)
                  : "the new plan’s"}{" "}
                credits.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDowngradeProduct(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!downgradeProduct) return
                const productId = downgradeProduct.id
                setDowngradeProduct(null)
                void choosePlan(productId)
              }}
            >
              Confirm downgrade
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel your subscription?</DialogTitle>
            <DialogDescription>
              Your plan will end on{" "}
              {formatDate(summary?.plan?.periodEnd ?? null)}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            <div>
              <p className="font-medium">Until then</p>
              <p className="text-muted-foreground">
                Your plan and credits stay available. There is no refund for the
                current period. You can undo this cancellation any time before
                the plan ends.
              </p>
            </div>
            <div>
              <p className="font-medium">When the plan ends</p>
              <p className="text-muted-foreground">
                You won’t be charged again. Unused included credits expire;
                purchased credits keep their current expiration date.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCancelDialogOpen(false)}
            >
              Keep plan
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setCancelDialogOpen(false)
                void cancelPlan()
              }}
            >
              Confirm cancellation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
