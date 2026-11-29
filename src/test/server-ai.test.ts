import { describe, expect, it } from "vitest";
import { handleApiRequest, sanitizePlainStructuredText } from "@/server/ai-handlers";

describe("GROZI server API handlers", () => {
  it("reports health without leaking secret values", async () => {
    const req = new Request("http://localhost:3000/api/health", { method: "GET" });
    const res = await handleApiRequest(req, {});
    expect(res).not.toBeNull();
    const json = (await res!.json()) as { ok: boolean; groqConfigured: boolean };
    expect(json.ok).toBe(true);
    expect(typeof json.groqConfigured).toBe("boolean");
  });

  it("strips raw markdown asterisks, headings, and backticks from Groq responses", () => {
    const raw =
      "<think>internal</think>\n### Reorder Plan\n*Header Note*\n- **Avocado**: order `10` units\n* **Spinach**: _low_";
    const cleaned = sanitizePlainStructuredText(raw);
    expect(cleaned).not.toContain("*");
    expect(cleaned).not.toContain("###");
    expect(cleaned).not.toContain("<think>");
    expect(cleaned).toContain("Reorder Plan:");
    expect(cleaned).toContain("Header Note");
    expect(cleaned).toContain("• Avocado: order 10 units");
  });

  it("rejects expired products in /api/ai/promotions with HTTP 400", async () => {
    const req = new Request("http://localhost:3000/api/ai/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businessName: "Annapurna Kirana",
        discountPercentage: 20,
        objective: "Move near-expiry stock",
        durationDays: 2,
        products: [
          {
            id: "p-expired",
            name: "Expired Banana Stem",
            unit: "pack",
            originalPrice: 32,
            discountedPrice: 25.6,
            stockAvailable: 10,
            daysToExpiry: -1,
          },
        ],
      }),
    });
    const res = await handleApiRequest(req, {});
    expect(res?.status).toBe(400);
  });

  it("returns grounded ₹ fallback for /api/ai/copilot when API key is absent", async () => {
    const req = new Request("http://localhost:3000/api/ai/copilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: "Which products are approaching expiry?",
        businessName: "Annapurna Kirana",
        metrics: {
          totalProducts: 20,
          totalStockValue: 21500,
          lowStockCount: 3,
          expiredBatchCount: 1,
          nearExpiry7dCount: 5,
          expiryValueAtRisk: 1420.5,
        },
        expiryItems: [
          {
            productName: "Cabbage - Red",
            batchNumber: "CAB-RED-01",
            daysRemaining: 2,
            quantityAtRisk: 9,
            purchaseValueAtRisk: 153,
            recommendedDiscountPct: 25,
          },
        ],
      }),
    });
    const res = await handleApiRequest(req, { GROQ_API_KEY: "" });
    expect(res?.status).toBe(200);
    const data = (await res!.json()) as { answer: string; intent: string; usedFallback: boolean };
    expect(data.intent).toBe("expiry");
    expect(data.usedFallback).toBe(true);
    expect(data.answer).toContain("1420.50");
    expect(data.answer).toContain("Cabbage - Red");
    expect(data.answer).not.toContain("**");
  });

  it("returns spoken regional fallback on /api/ai/voice-advisor without markdown", async () => {
    const req = new Request("http://localhost:3000/api/ai/voice-advisor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        spokenQuery: "Aaj ki dukaan ki salah dijiye",
        languageCode: "hi",
        languageName: "Hindi",
        businessName: "Annapurna Kirana",
        metrics: {
          totalProducts: 20,
          totalStockValue: 21500,
          lowStockCount: 3,
          expiredBatchCount: 1,
          nearExpiry7dCount: 5,
          expiryValueAtRisk: 1420,
        },
      }),
    });
    const res = await handleApiRequest(req, { GROQ_VOICE_API_KEY: "", GROQ_API_KEY: "" });
    expect(res?.status).toBe(200);
    const data = (await res!.json()) as { speechText: string; usedFallback: boolean };
    expect(data.usedFallback).toBe(true);
    expect(data.speechText).toContain("Annapurna Kirana");
    expect(data.speechText).not.toContain("**");
  });
});
