import { createFileRoute, redirect } from "@tanstack/react-router";

/** Legacy URL retained only to avoid dead links; no credential flow is shown. */
export const Route = createFileRoute("/reset-password")({
  beforeLoad: () => {
    throw redirect({ to: "/workspace/overview", replace: true });
  },
});
