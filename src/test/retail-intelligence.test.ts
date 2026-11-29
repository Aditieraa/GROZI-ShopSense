import { beforeEach, describe, expect, it } from "vitest";
import {
  aggregateDemandPulse,
  buildMarkdownLadder,
  compareReceiving,
  estimateShelfGaps,
  extractWhatsAppOrderDraft,
} from "@/lib/retail-intelligence";
import {
  enqueueOfflineOperation,
  flushOfflineOperations,
  listOfflineOperations,
} from "@/lib/offline-queue";
import { initialProducts, initialPurchaseOrders } from "@/lib/grozi-data";

describe("next-generation retail intelligence", () => {
  beforeEach(() => window.localStorage.clear());

  it("suppresses neighbourhood demand groups below the privacy threshold", () => {
    const pulse = aggregateDemandPulse([
      {
        productLabel: "Milk",
        category: "Dairy",
        period: "baseline",
        units: 10,
        participantToken: "a",
      },
      {
        productLabel: "Milk",
        category: "Dairy",
        period: "baseline",
        units: 11,
        participantToken: "b",
      },
      {
        productLabel: "Milk",
        category: "Dairy",
        period: "current",
        units: 15,
        participantToken: "a",
      },
      {
        productLabel: "Milk",
        category: "Dairy",
        period: "current",
        units: 17,
        participantToken: "b",
      },
      {
        productLabel: "Bread",
        category: "Bakery",
        period: "baseline",
        units: 8,
        participantToken: "a",
      },
      {
        productLabel: "Bread",
        category: "Bakery",
        period: "baseline",
        units: 9,
        participantToken: "b",
      },
      {
        productLabel: "Bread",
        category: "Bakery",
        period: "baseline",
        units: 8,
        participantToken: "c",
      },
      {
        productLabel: "Bread",
        category: "Bakery",
        period: "current",
        units: 12,
        participantToken: "a",
      },
      {
        productLabel: "Bread",
        category: "Bakery",
        period: "current",
        units: 11,
        participantToken: "b",
      },
      {
        productLabel: "Bread",
        category: "Bakery",
        period: "current",
        units: 10,
        participantToken: "c",
      },
    ]);
    expect(pulse).toHaveLength(1);
    expect(pulse[0]).toMatchObject({
      productLabel: "Bread",
      participatingMerchants: 3,
      direction: "rising",
    });
    expect(JSON.stringify(pulse)).not.toContain('"a"');
  });

  it("matches authorised WhatsApp orders without guessing unavailable lines", () => {
    const product = { ...initialProducts[0]!, name: "Fresh Milk", stock: 3 };
    const draft = extractWhatsAppOrderDraft(
      "Customer: Riya\n2 Fresh Milk\n9 Mystery biscuits",
      [product],
      "authorised_export",
    );
    expect(draft.customerName).toBe("Riya");
    expect(draft.lines[0]).toMatchObject({ status: "matched", productId: product.id, quantity: 2 });
    expect(draft.lines[1]).toMatchObject({ status: "unavailable", productId: null });
  });

  it("finds quantity and invoice-price receiving discrepancies before approval", () => {
    const po = initialPurchaseOrders[0]!;
    const line = po.items[0]!;
    const issues = compareReceiving(
      po,
      [{ productId: line.productId, quantity: line.quantityOrdered - 1, unitCost: line.unitCost }],
      [
        {
          productId: line.productId,
          quantity: line.quantityOrdered - 1,
          unitCost: line.unitCost + 4,
        },
      ],
    );
    expect(issues.some((issue) => issue.type === "quantity")).toBe(true);
    expect(issues.some((issue) => issue.type === "price" && issue.financialImpact > 0)).toBe(true);
  });

  it("blocks receiving approval when an invoice line is absent", () => {
    const po = initialPurchaseOrders[0]!;
    const line = po.items[0]!;
    const issues = compareReceiving(
      po,
      [{ productId: line.productId, quantity: line.quantityOrdered, unitCost: line.unitCost }],
      [],
    );
    expect(issues.some((issue) => issue.type === "missing" && /invoice/i.test(issue.detail))).toBe(
      true,
    );
  });

  it("marks only substantial low-detail shelf bands as visual observations", () => {
    const width = 90;
    const height = 120;
    const pixels = new Uint8ClampedArray(width * height * 4);
    pixels.fill(255);
    const gaps = estimateShelfGaps(pixels, width, height);
    expect(gaps.length).toBeGreaterThan(0);
    expect(gaps.every((gap) => gap.emptyFraction >= 0.28 && gap.confidence <= 72)).toBe(true);
  });

  it("never proposes a markdown below the configured margin floor", () => {
    const product = { ...initialProducts[0]!, price: 100, cost: 70 };
    const ladder = buildMarkdownLadder(product, 2, 20);
    expect(ladder).toHaveLength(3);
    expect(ladder.every((stage) => stage.marginPercent >= 20)).toBe(true);
    expect(buildMarkdownLadder(product, -1, 20)).toEqual([]);
  });

  it("persists offline operations and marks failed syncs for manual review", async () => {
    const operation = enqueueOfflineOperation({
      businessId: "biz-test",
      kind: "stock_adjustment",
      payload: { productId: "p-1", delta: 2, reason: "Offline count" },
    });
    expect(listOfflineOperations("biz-test")).toHaveLength(1);
    const result = await flushOfflineOperations("biz-test", async () => {
      throw new Error("network uncertain");
    });
    expect(result).toEqual({ synced: 0, needsReview: 1 });
    expect(listOfflineOperations("biz-test")[0]).toMatchObject({
      id: operation.id,
      status: "needs_review",
      attempts: 1,
    });
  });
});
