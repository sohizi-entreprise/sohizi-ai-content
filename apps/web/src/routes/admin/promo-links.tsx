import { createFileRoute } from "@tanstack/react-router"
import { PromoLinksPage } from "@/features/admin/components/promo-links-page"

export const Route = createFileRoute("/admin/promo-links")({
  component: PromoLinksPage,
})
