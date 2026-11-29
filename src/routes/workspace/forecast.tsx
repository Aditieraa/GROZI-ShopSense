import { createFileRoute } from "@tanstack/react-router";
import { ForecastPage } from "@/components/grozi/pages";
export const Route = createFileRoute("/workspace/forecast")({ component: ForecastPage });
