import { describe, expect, it } from "vitest";
import { handleApiRequest, sanitizePlainStructuredText } from "@/server/ai-handlers";

async function signWebhookBody(body: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)),
  );
  return `sha256=${[...signature].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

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

  it("verifies WhatsApp webhook challenges and rejects unsigned callbacks", async () => {
    const env = {
      WHATSAPP_WEBHOOK_VERIFY_TOKEN: "verify-token",
      WHATSAPP_WEBHOOK_APP_SECRET: "app-secret",
    };
    const challenge = await handleApiRequest(
      new Request(
        "http://localhost/api/integrations/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=verify-token&hub.challenge=abc123",
      ),
      env,
    );
    expect(challenge?.status).toBe(200);
    expect(await challenge?.text()).toBe("abc123");

    const body = JSON.stringify({ object: "whatsapp_business_account", entry: [{}] });
    const rejected = await handleApiRequest(
      new Request("http://localhost/api/integrations/whatsapp/webhook", {
        method: "POST",
        body,
      }),
      env,
    );
    expect(rejected?.status).toBe(401);

    const accepted = await handleApiRequest(
      new Request("http://localhost/api/integrations/whatsapp/webhook", {
        method: "POST",
        headers: {
          "x-hub-signature-256": await signWebhookBody(body, env.WHATSAPP_WEBHOOK_APP_SECRET),
        },
        body,
      }),
      env,
    );
    expect(accepted?.status).toBe(200);
    expect(await accepted?.json()).toMatchObject({ accepted: true, processing: "not_enabled" });
  });
});
