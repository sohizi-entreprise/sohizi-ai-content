import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

export type CookieChoice = "accepted" | "rejected"

type ConsentResponse = { choice: CookieChoice | null }

const CONSENT_ENDPOINT = "/api/analytics/consent"
const consentKey = ["cookie-consent"] as const

async function consentRequest(init?: RequestInit): Promise<ConsentResponse> {
  const response = await fetch(CONSENT_ENDPOINT, {
    credentials: "include",
    ...init,
  })
  if (!response.ok) throw new Error("Cookie preference request failed")
  return (await response.json()) as ConsentResponse
}

/** The saved analytics choice. It is kept per browser, not per account. */
export function useCookieConsent() {
  const queryClient = useQueryClient()
  const saved = useQuery({
    queryKey: consentKey,
    queryFn: () => consentRequest(),
  })
  const save = useMutation({
    mutationFn: (choice: CookieChoice) =>
      consentRequest({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      }),
    onSuccess: (data) => queryClient.setQueryData(consentKey, data),
  })

  let error: string | null = null
  if (save.isError) {
    error = "Your choice could not be saved. Please try again."
  } else if (saved.isError) {
    error = "Your preference could not be loaded. Please try again."
  }

  return {
    choice: saved.data?.choice ?? null,
    loading: saved.isPending,
    saving: save.isPending,
    error,
    choose: (choice: CookieChoice) => save.mutate(choice),
  }
}
