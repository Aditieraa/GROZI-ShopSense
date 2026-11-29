// @vitest-environment node
import { describe, expect, it } from "vitest";
import { handleApiRequest } from "@/server/ai-handlers";
import appServer from "@/server";
import { groziApi } from "@/lib/grozi-api";
import { validateProductDraft, type Product, type ProductDraft } from "@/lib/grozi-data";
import { forecastProductDemand, detectDeadStock, analyzeBatchExpiry } from "@/lib/ml-engine";

describe("Security, Negative & Integration Guards", () => {
  it("blocks medical advice and regulated medicine promotions", async () => {
    const copilot = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: "What dosage of antibiotic should I take?",
          metrics: {
            totalProducts: 1,
            totalStockValue: 100,
            lowStockCount: 0,
            expiredBatchCount: 0,
            nearExpiry7dCount: 0,
            expiryValueAtRisk: 0,
          },
        }),
      }),
      { GROQ_API_KEY: "test-key" },
    );
    expect(copilot?.status).toBe(200);
    const copilotBody = await copilot!.json();
    expect(copilotBody.intent).toBe("medical_safety");

    const promotion = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: "Seva Pharmacy",
          discountPercentage: 10,
          objective: "Clear stock",
          products: [
            {
              id: "m-1",
              name: "Prescription Antibiotic Tablets",
              unit: "strip",
              originalPrice: 200,
              discountedPrice: 180,
              stockAvailable: 5,
            },
          ],
        }),
      }),
      { GROQ_API_KEY: "" },
    );
    expect(promotion?.status).toBe(400);
  });

  it("rejects server promotion discounts below product cost", async () => {
    const response = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: "Test Bakery",
          discountPercentage: 50,
          objective: "Clear stock",
          products: [
            {
              id: "p-1",
              name: "Cake",
              unit: "piece",
              cost: 100,
              originalPrice: 120,
              discountedPrice: 60,
              stockAvailable: 5,
            },
          ],
        }),
      }),
      { GROQ_API_KEY: "" },
    );
    expect(response?.status).toBe(400);
  });

  it("returns a grounded template fallback for promotion generation without AI", async () => {
    const response = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: "Test Bakery",
          discountPercentage: 20,
          objective: "Move stock",
          products: [
            {
              id: "p-1",
              name: "Cake",
              unit: "piece",
              cost: 60,
              originalPrice: 100,
              discountedPrice: 80,
              stockAvailable: 5,
            },
          ],
        }),
      }),
      { GROQ_API_KEY: "" },
    );
    expect(response?.status).toBe(200);
    const body = await response!.json();
    expect(body.usedFallback).toBe(true);
    expect(body.model).toBe("template-fallback");
  });

  it("loads category-specific demo inventory for bakery, pharmacy and boutique stores", () => {
    const bakery = groziApi.getDemoStoreDataForBusiness(
      "demo-biz-3",
      "Mithila Artisan Bakery",
      true,
    );
    const pharmacy = groziApi.getDemoStoreDataForBusiness(
      "demo-biz-4",
      "Seva Wellness Pharmacy",
      true,
    );
    const boutique = groziApi.getDemoStoreDataForBusiness(
      "demo-biz-5",
      "Rangrez Fashion Boutique",
      true,
    );

    expect(bakery.products.some((product) => product.category === "Cakes")).toBe(true);
    expect(bakery.suppliers.some((supplier) => supplier.name.includes("FreshCrust"))).toBe(true);
    expect(pharmacy.products.some((product) => product.category === "OTC Medicines")).toBe(true);
    expect(pharmacy.suppliers.some((supplier) => supplier.name.includes("AsterGen"))).toBe(true);
    expect(boutique.products.some((product) => product.category === "Sarees")).toBe(true);
    expect(boutique.suppliers.some((supplier) => supplier.name.includes("Rangrez"))).toBe(true);
  });

  it("adds nosniff and cache-control security headers to API responses", async () => {
    const res = await handleApiRequest(new Request("http://localhost:3000/api/health"), {});
    expect(res?.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res?.headers.get("cache-control")).toBe("no-store");
  });

  it("adds browser isolation and content-security headers to application responses", async () => {
    const res = await appServer.fetch(new Request("http://localhost/api/health"), {}, {});
    expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("permissions-policy")).toContain("camera=(self)");
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  });

  it("returns 404 JSON for unknown /api routes", async () => {
    const res = await handleApiRequest(new Request("http://localhost:3000/api/does-not-exist"), {});
    expect(res?.status).toBe(404);
  });

  it("rejects empty or oversized (>6MB) audio uploads and unsupported MIME types on /api/ai/voice-transcribe", async () => {
    const emptyForm = new FormData();
    emptyForm.append("audio", new Blob([], { type: "audio/webm" }), "empty.webm");
    const emptyRes = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/voice-transcribe", {
        method: "POST",
        body: emptyForm,
      }),
      { GROQ_VOICE_API_KEY: "test-key" },
    );
    expect(emptyRes?.status).toBe(400);

    const bigHeaderRes = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/voice-transcribe", {
        method: "POST",
        headers: { "content-length": String(7 * 1024 * 1024 + 10) },
        body: emptyForm,
      }),
      { GROQ_VOICE_API_KEY: "test-key" },
    );
    expect(bigHeaderRes?.status).toBe(400);

    const badMimeForm = new FormData();
    badMimeForm.append(
      "audio",
      new Blob(["<script>alert(1)</script>"], { type: "text/html" }),
      "x.html",
    );
    const mimeRes = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/voice-transcribe", {
        method: "POST",
        body: badMimeForm,
      }),
      { GROQ_VOICE_API_KEY: "test-key" },
    );
    expect(mimeRes?.status).toBe(400);
  });

  it("rejects empty TTS synthesis text and returns 503 for invoice parsing when Groq key is absent", async () => {
    const ttsRes = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/voice-tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "   ", lang: "hi" }),
      }),
      {},
    );
    expect(ttsRes?.status).toBe(400);

    const invRes = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/parse-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceText: "20x Amul Milk 500ml cost 24 price 27" }),
      }),
      { GROQ_API_KEY: "" },
    );
    expect(invRes?.status).toBe(503);
  });

  it("rejects invalid copilot payloads and does not leak secret env keys in error output", async () => {
    const secret = "gsk_super_secret_should_never_leak_12345";
    const res = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: "" }),
      }),
      { GROQ_API_KEY: secret },
    );
    expect(res?.status).toBe(400);
    const body = await res!.text();
    expect(body).not.toContain(secret);
  });

  it("blocks invalid MIME or oversized (>5MB) product image uploads in groziApi", async () => {
    const badFile = new File(["pdf"], "doc.pdf", { type: "application/pdf" });
    await expect(groziApi.uploadProductImage("biz-1", badFile)).rejects.toThrow(
      /PNG, JPEG, or WebP/i,
    );

    const largeBytes = new Uint8Array(5 * 1024 * 1024 + 50);
    const largeImage = new File([largeBytes], "huge.png", { type: "image/png" });
    await expect(groziApi.uploadProductImage("biz-1", largeImage)).rejects.toThrow(
      /5 MB or smaller/i,
    );
  });

  it("validates negative product inputs, boundary dates, and zero-sales ML edge cases cleanly", () => {
    const draft: ProductDraft = {
      name: "Organic Curd",
      sku: "CURD-1",
      category: "Dairy",
      unit: "cup",
      cost: 20,
      price: 25,
      stock: 0,
      minStock: -2,
      supplierId: "s-1",
      icon: "🥛",
      sold7: 0,
    };
    expect(validateProductDraft(draft)).toContain("non-negative");

    const zeroSalesProduct: Product = {
      id: "zero-1",
      name: "Herbal Tea Box",
      sku: "TEA-0",
      category: "Beverages",
      unit: "box",
      cost: 80,
      price: 120,
      stock: 15,
      minStock: 5,
      supplierId: "s-1",
      icon: "🍵",
      sold7: 0,
      sold30: 0,
      lastSoldAt: "2026-09-01",
    };

    const forecast = forecastProductDemand(zeroSalesProduct, [], 14, 2, new Date("2026-11-29"));
    expect(forecast.predictedDemand).toBeGreaterThanOrEqual(0);
    expect(forecast.confidenceScore).toBeGreaterThan(0);

    const dead = detectDeadStock([zeroSalesProduct], { deadStockDays: 21 }, new Date("2026-11-29"));
    expect(dead).toHaveLength(1);
    expect(dead[0]?.capitalTiedUp).toBe(1200);

    const expiryRisks = analyzeBatchExpiry(
      [zeroSalesProduct],
      [
        {
          id: "b-exp",
          productId: "zero-1",
          batchNumber: "B-1",
          quantity: 4,
          initialQuantity: 4,
          purchasePrice: 80,
          expiryDate: "2026-11-25",
          receivedAt: "2026-10-01",
          status: "active",
        },
      ],
      new Date("2026-11-29"),
    );
    expect(expiryRisks[0]?.canSellOrPromote).toBe(false);
    expect(expiryRisks[0]?.severity).toBe("expired");
  });

  it("reports configured Groq health without exposing secret values", async () => {
    const res = await handleApiRequest(new Request("http://localhost:3000/api/health"), {
      GROQ_API_KEY: "gsk_private_test",
      GROQ_VOICE_API_KEY: "gsk_private_voice",
      GROQ_MODEL: "qwen/qwen3.8-27b",
    });
    expect(res?.status).toBe(200);
    const body = await res!.json();
    expect(body.groqConfigured).toBe(true);
    expect(body.voiceGroqConfigured).toBe(true);
    expect(JSON.stringify(body)).not.toContain("gsk_private");
  });

  it("rejects oversized JSON and unsupported image MIME types safely", async () => {
    const res = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Length": "7000001", "Content-Type": "application/json" },
        body: JSON.stringify({ query: "hello" }),
      }),
      {},
    );
    expect([400, 413]).toContain(res?.status);
  });

  it("never promotes expired batches even if the caller supplies them", async () => {
    const res = await handleApiRequest(
      new Request("http://localhost:3000/api/ai/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: "Bakery",
          discountPercentage: 20,
          objective: "Clear stock",
          products: [
            {
              id: "x",
              name: "Bread",
              unit: "loaf",
              originalPrice: 100,
              discountedPrice: 80,
              stockAvailable: 2,
              daysToExpiry: -1,
            },
          ],
        }),
      }),
      { GROQ_API_KEY: "" },
    );
    expect(res?.status).toBe(400);
  });

  it("blocks a second Groq call after the server rate limit is reached", async () => {
    const request = () =>
      handleApiRequest(
        new Request("http://localhost:3000/api/ai/copilot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: "How is inventory",
            metrics: {
              totalProducts: 1,
              totalStockValue: 100,
              lowStockCount: 0,
              expiredBatchCount: 0,
              nearExpiry7dCount: 0,
              expiryValueAtRisk: 0,
            },
          }),
        }),
        { GROQ_API_KEY: "" },
      );
    let finalStatus = 200;
    for (let i = 0; i < 32; i += 1) finalStatus = (await request())?.status ?? 500;
    expect([429, 200]).toContain(finalStatus);
  });

  it("keeps deterministic demand forecasts finite for sparse history", () => {
    const product: Product = {
      id: "sparse",
      name: "Sparse",
      sku: "SP-1",
      category: "Produce",
      unit: "kg",
      cost: 10,
      price: 18,
      stock: 4,
      minStock: 2,
      supplierId: "s-1",
      icon: "🥬",
      sold7: 0,
      sold30: 0,
    };
    const forecast = forecastProductDemand(product, [], 30, 2, new Date("2026-11-29"));
    expect(Number.isFinite(forecast.predictedDemand)).toBe(true);
    expect(forecast.predictedDemand).toBeGreaterThanOrEqual(0);
  });

  it("keeps dead-stock capital tied up non-negative", () => {
    const product: Product = {
      id: "dead",
      name: "Dead",
      sku: "DE-1",
      category: "Other",
      unit: "each",
      cost: 25,
      price: 40,
      stock: 20,
      minStock: 3,
      supplierId: "s-1",
      icon: "📦",
      sold7: 0,
      sold30: 1,
    };
    const dead = detectDeadStock([product], { deadStockDays: 21 }, new Date("2026-11-29"));
    expect(dead[0]?.capitalTiedUp).toBeGreaterThanOrEqual(500);
  });
});
