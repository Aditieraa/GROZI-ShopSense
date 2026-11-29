import { createFileRoute } from "@tanstack/react-router";
import { RetailIntelligencePage } from "@/components/grozi/retail-intelligence-page";

export const Route = createFileRoute("/workspace/retail-intelligence")({
  component: RetailIntelligencePage,
});
