import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

describe("App routing", () => {
  it.each([
    "/",
    "/login",
    "/signup",
    "/reset-password",
    "/workspace/overview",
    "/workspace/inventory",
    "/workspace/insights",
    "/workspace/retail-intelligence",
    "/workspace/voice-advisor",
    "/workspace/action-centre",
    "/workspace/forecast",
    "/workspace/expiry",
    "/workspace/promotions",
    "/workspace/analytics",
    "/workspace/suppliers",
    "/workspace/reports",
    "/workspace/settings",
    "/workspace/assistant",
    "/workspace/vision",
  ])("matches a dedicated route for %s", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes(path);
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
