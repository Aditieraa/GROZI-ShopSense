import { createFileRoute } from "@tanstack/react-router";
import { PublicCustomerStorefront } from "@/components/grozi/customer-storefront";

export const Route = createFileRoute("/shop")({
  head: () => ({
    title: "GROZI Local Shop",
    meta: [
      { name: "description", content: "Public GROZI customer storefront with live local offers." },
    ],
  }),
  component: PublicCustomerStorefront,
});
