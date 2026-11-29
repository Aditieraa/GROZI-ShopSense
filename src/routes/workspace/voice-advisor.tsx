import { createFileRoute } from "@tanstack/react-router";
import { VoiceAdvisorPage } from "@/components/grozi/voice-advisor-page";

export const Route = createFileRoute("/workspace/voice-advisor")({
  component: VoiceAdvisorPage,
});
