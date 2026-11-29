import { createFileRoute } from "@tanstack/react-router";
import { OverviewPage } from "@/components/grozi/pages";
export const Route = createFileRoute("/workspace/overview")({ component: OverviewPage });
