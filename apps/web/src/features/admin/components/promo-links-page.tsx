import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Button } from "@sohizi/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@sohizi/ui/table"
import { Switch } from "@sohizi/ui/switch"
import {
  deleteAdminPromoLinkMutationOptions,
  listAdminPromoLinksQueryOptions,
  updateAdminPromoLinkMutationOptions,
} from "../query-mutation"
import { PromoLinkFormDialog } from "./promo-link-form-dialog"
import type { AdminPromoLink } from "../types"
import { getErrorMessage } from "@/lib/errors"

const formatExpiresAt = (iso: string | null) => {
  if (!iso) return "Never"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString()
}

export function PromoLinksPage() {
  const {
    data: promoLinks = [],
    isLoading,
    error,
  } = useQuery(listAdminPromoLinksQueryOptions())
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AdminPromoLink | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const updateMutation = useMutation(updateAdminPromoLinkMutationOptions())
  const deleteMutation = useMutation(deleteAdminPromoLinkMutationOptions())

  const openCreate = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const openEdit = (promoLink: AdminPromoLink) => {
    setEditing(promoLink)
    setDialogOpen(true)
  }

  const handleCopyLink = async (promoLink: AdminPromoLink) => {
    const url = `${window.location.origin}/sign-up?promo=${encodeURIComponent(promoLink.code)}`
    await navigator.clipboard.writeText(url)
    setCopiedId(promoLink.id)
    window.setTimeout(() => {
      setCopiedId((current) => (current === promoLink.id ? null : current))
    }, 2000)
  }

  const handleDelete = async (promoLink: AdminPromoLink) => {
    if (
      !window.confirm(
        `Delete promo link “${promoLink.code}”? This cannot be undone.`,
      )
    ) {
      return
    }
    setActionError(null)
    try {
      await deleteMutation.mutateAsync(promoLink.id)
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to delete promo link"))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Promo links</h1>
          <p className="text-sm text-muted-foreground">
            Create registration links that grant a free credit pack when new
            users sign up.
          </p>
        </div>
        <Button onClick={openCreate}>Create promo link</Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading promo links…</p>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive">Failed to load promo links</p>
      ) : null}
      {actionError ? (
        <p className="text-sm text-destructive">{actionError}</p>
      ) : null}

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Credits</TableHead>
              <TableHead>Uses</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>Enabled</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {promoLinks.map((promoLink) => (
              <TableRow key={promoLink.id}>
                <TableCell className="font-mono text-sm">
                  {promoLink.code}
                </TableCell>
                <TableCell className="max-w-md text-sm text-muted-foreground">
                  {promoLink.description}
                </TableCell>
                <TableCell className="font-medium text-sm">
                  {promoLink.credits.toLocaleString()}
                </TableCell>
                <TableCell className="text-sm">
                  {promoLink.usedCount} /{" "}
                  {promoLink.maxUses != null
                    ? promoLink.maxUses.toLocaleString()
                    : "∞"}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {formatExpiresAt(promoLink.expiresAt)}
                </TableCell>
                <TableCell>
                  <Switch
                    checked={promoLink.enabled}
                    onCheckedChange={(checked) =>
                      updateMutation.mutate({
                        id: promoLink.id,
                        input: { enabled: checked },
                      })
                    }
                  />
                </TableCell>
                <TableCell className="space-x-2 text-right">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleCopyLink(promoLink)}
                  >
                    {copiedId === promoLink.id ? "Copied" : "Copy link"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEdit(promoLink)}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleDelete(promoLink)}
                  >
                    Delete
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!isLoading && promoLinks.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-8 text-center text-muted-foreground"
                >
                  No promo links yet.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      <PromoLinkFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        promoLink={editing}
      />
    </div>
  )
}
