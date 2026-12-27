import { useCreateOrganization } from "@sohizi/account"
import { Button } from "@sohizi/ui/button"
import { Input } from "@sohizi/ui/input"
import { Label } from "@sohizi/ui/label"
import { Spinner } from "@sohizi/ui/spinner"

export function CreateOrganizationForm({
  onCreated,
  submitLabel = "Continue",
}: {
  onCreated: () => void | Promise<void>
  submitLabel?: string
}) {
  const { name, setName, slug, error, loading, submit } = useCreateOrganization(
    { onCreated },
  )

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="org-name">Organization Name</Label>
        <Input
          id="org-name"
          type="text"
          placeholder="My Studio"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />
        {name && <p className="text-xs text-muted-foreground">Slug: {slug}</p>}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button
        type="submit"
        className="w-full"
        disabled={loading || !name.trim()}
      >
        {loading && <Spinner />}
        {loading ? "Creating..." : submitLabel}
      </Button>
    </form>
  )
}
