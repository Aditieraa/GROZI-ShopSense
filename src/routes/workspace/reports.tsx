import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "@/components/grozi/pages";
export const Route = createFileRoute("/workspace/reports")({ component: ReportsPage });
