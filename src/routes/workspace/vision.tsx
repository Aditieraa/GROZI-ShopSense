import { createFileRoute } from "@tanstack/react-router";
import { GroziVisionPage } from "@/components/grozi/grozi-vision-page";

export const Route = createFileRoute("/workspace/vision")({ component: GroziVisionPage });
