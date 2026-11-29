import { createFileRoute, redirect } from "@tanstack/react-router";

/** Legacy entry URL retained so old links open the workspace without registration. */
export const Route = createFileRoute("/signup")({
  beforeLoad: () => {
    throw redirect({ to: "/workspace/overview", replace: true });
  },
});
