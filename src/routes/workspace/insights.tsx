import { createFileRoute } from "@tanstack/react-router";
import { InsightsPage } from "@/components/grozi/pages";
export const Route = createFileRoute("/workspace/insights")({ component: InsightsPage });
