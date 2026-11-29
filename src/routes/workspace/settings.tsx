import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/components/grozi/pages";
export const Route = createFileRoute("/workspace/settings")({ component: SettingsPage });
