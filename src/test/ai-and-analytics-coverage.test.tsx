import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/lib/language";
import { WorkspaceProvider } from "@/lib/grozi-state";
import { AssistantPage } from "@/components/grozi/assistant-page";
import { ForecastPage, InsightsPage } from "@/components/grozi/intelligence-pages";
import { AnalyticsPage } from "@/components/grozi/commerce-pages";
import { handleApiRequest } from "@/server/ai-handlers";
import { generateWhatsAppQrDataUrl } from "@/lib/whatsapp";

beforeAll(() => {
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    Link: ({
      children,
      to,
      ...rest
    }: {
      children: React.ReactNode;
      to?: string;
      [k: string]: unknown;
    }) => (
      <a href={typeof to === "string" ? to : "#"} {...rest}>
        {children}
      </a>
    ),
    useNavigate: () => vi.fn(),
  };
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

function renderWorkspacePage(ui: React.ReactNode) {
  return render(
    <LanguageProvider>
      <WorkspaceProvider>{ui}</WorkspaceProvider>
    </LanguageProvider>,
  );
}

describe("AI Copilot, Intelligence, Analytics & Server Handler Coverage", () => {
  it("renders AssistantPage and answers quick prompts cleanly without raw markdown", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          answer: "Recommended restocks:\n• **Amul Milk**: order 12 packs",
          intent: "reorder",
          model: "qwen/qwen3.8-27b",
          usedFallback: false,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    renderWorkspacePage(<AssistantPage />);
    expect(await screen.findByText("Grozi AI Copilot")).toBeTruthy();

    const quickBtn = screen.getByRole("button", {
      name: /Which products should I reorder today\?/i,
    });
    fireEvent.click(quickBtn);

    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /Read aloud/i }).length).toBeGreaterThan(1);
      expect(screen.getByText(/Amul Milk: order 12 packs/i)).toBeTruthy();
    });
  });

  it("renders InsightsPage, ForecastPage with horizon switching, and AnalyticsPage with date filters", async () => {
    renderWorkspacePage(<InsightsPage />);
    expect(await screen.findByText(/Zero-waste rescue rule/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Refresh AI analysis/i }));

    cleanup();
    renderWorkspacePage(<ForecastPage />);
    expect(await screen.findByText(/Recommended reorders/i)).toBeTruthy();
    const horizonBtn = screen.getByRole("button", { name: /14 days/i });
    fireEvent.click(horizonBtn);
    expect(await screen.findByText(/Recommended reorders \(14-day horizon\)/i)).toBeTruthy();

    cleanup();
    renderWorkspacePage(<AnalyticsPage />);
    expect(await screen.findByText(/Sales analytics/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /7 days/i }));
  });

  it("handles all copilot intents and grounded promotion fallback cleanly on the server", async () => {
    const baseMetrics = {
      totalProducts: 20,
      totalStockValue: 21500,
      lowStockCount: 3,
      expiredBatchCount: 1,
      nearExpiry7dCount: 5,
      expiryValueAtRisk: 1420,
      revenueLast30Days: 45200,
      grossProfitLast30Days: 11800,
    };

    const cases: Array<[string, string]> = [
      ["Which products should I reorder today?", "reorder"],
      ["Which items are dead stock?", "dead_stock"],
      ["What are my best-selling items?", "top_sellers"],
      ["How is my store performing?", "store_performance"],
      ["Give me a quick summary", "general"],
    ];

    for (const [query, expectedIntent] of cases) {
      const res = await handleApiRequest(
        new Request("http://localhost:3000/api/ai/copilot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query,
            businessName: "Annapurna Kirana",
            metrics: baseMetrics,
            lowStockItems: [{ name: "Amul Milk", stock: 2, minStock: 6, unit: "pack" }],
            deadStockItems: [
              {
                productName: "Tea Tin",
                unsoldDays: 32,
                capitalTiedUp: 640,
                quantityRemaining: 8,
              },
            ],
            topSellers: [{ name: "Fruit Bread", qty: 42, revenue: 1680 }],
          }),
        }),
        { GROQ_API_KEY: "" },
      );
      expect(res?.status).toBe(200);
      const data = (await res!.json()) as { answer: string; intent: string };
      expect(data.intent).toBe(expectedIntent);
      expect(data.answer).not.toContain("**");
    }

    const promoRes = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: "Annapurna Kirana",
          discountPercentage: 25,
          objective: "Move near-expiry stock",
          durationDays: 2,
          products: [
            {
              id: "p-1",
              name: "Fruit Bread",
              unit: "pack",
              originalPrice: 20,
              discountedPrice: 15,
              stockAvailable: 6,
              daysToExpiry: 2,
            },
          ],
        }),
      }),
      { GROQ_API_KEY: "" },
    );
    expect(promoRes?.status).toBe(200);
    const promo = (await promoRes!.json()) as { whatsappMessage: string; usedFallback: boolean };
    expect(promo.usedFallback).toBe(true);
    expect(promo.whatsappMessage).toContain("₹15.00");
    expect(promo.whatsappMessage).not.toContain("*");

    const qrUrl = await generateWhatsAppQrDataUrl("https://wa.me/919845023190?text=Offer");
    expect(qrUrl).toMatch(/^data:image\/png;base64,/);
  });
});
