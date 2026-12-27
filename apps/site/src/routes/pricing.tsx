import { createFileRoute } from "@tanstack/react-router"
import { PricingPage } from "@/features/landing/pages/pricing-page"

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      {
        title: "Pricing — Sohizi Lab",
      },
      {
        name: "description",
        content:
          "Credit-based plans for Sohizi Lab. Starter $19, Creator $29, Studio $49, or Pro $79 a month, with credit top-ups when you need more.",
      },
    ],
  }),
  component: PricingPage,
})
