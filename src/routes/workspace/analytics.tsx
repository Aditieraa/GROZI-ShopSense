import { createFileRoute } from "@tanstack/react-router";
import { AnalyticsPage } from "@/components/grozi/pages";
export const Route = createFileRoute("/workspace/analytics")({ component: AnalyticsPage });
