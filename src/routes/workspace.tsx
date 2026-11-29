import { createFileRoute } from "@tanstack/react-router";
import { WorkspaceLayout } from "@/components/grozi/workspace-shell";

export const Route = createFileRoute("/workspace")({ component: WorkspaceLayout });
