import { createFileRoute, redirect } from "@tanstack/react-router";

/** Legacy entry URL retained so old links never block evaluation with authentication. */
export const Route = createFileRoute("/login")({
  beforeLoad: () => {
    throw redirect({ to: "/workspace/overview", replace: true });
  },
});
