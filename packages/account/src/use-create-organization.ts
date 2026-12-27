import { captureAnalyticsEvent } from "@sohizi/analytics/browser"
import { useState } from "react"
import { organization } from "./auth-client"
import { generateSlugSuffix, toSlug } from "./names"

export function useCreateOrganization({
  onCreated,
}: {
  onCreated: () => void | Promise<void>
}) {
  const [name, setName] = useState("")
  const [slugSuffix, setSlugSuffix] = useState(() => generateSlugSuffix())
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const slug = toSlug(name, slugSuffix)

  const submit = async (e: { preventDefault: () => void }) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    const { data, error: createError } = await organization.create({
      name,
      slug,
    })
    if (createError) {
      setError(createError.message || "Failed to create organization")
      setLoading(false)
      return
    }

    captureAnalyticsEvent("organization_created", {})
    await organization.setActive({ organizationId: data.id })
    await onCreated()
    setName("")
    setSlugSuffix(generateSlugSuffix())
    setLoading(false)
  }

  return { name, setName, slug, error, loading, submit }
}
