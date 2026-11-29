import { describe, expect, it } from "vitest";
import {
  defaultBusinessSettings,
  initialBatches,
  initialDemoSales,
  initialProducts,
  initialSuppliers,
  type Product,
} from "@/lib/grozi-data";
import {
  analyzeBatchExpiry,
  buildDailySalesByProduct,
  detectDeadStock,
  detectDemandAnomalies,
  forecastProductDemand,
  mineProductAffinities,
  runStoreIntelligence,
  simulateDigitalTwin,
  simulateDiscountScenario,
} from "@/lib/ml-engine";

const now = new Date();

describe("GROZI ML & Intelligence Engine", () => {
  it("uses statistical baseline when historical sales data is sparse (< 7 days)", () => {
    const prod = initialProducts[7]!; // Lemon
    const result = forecastProductDemand(
      prod,
      [{ date: now.toISOString().slice(0, 10), quantity: 3, revenue: 3 }],
      7,
      2,
      now,
    );
    expect(result.isBaselineOnly).toBe(true);
    expect(result.modelUsed).toBe("moving_average_baseline");
    expect(result.predictedDemand).toBeGreaterThan(0);
    expect(result.series.some((pt) => pt.forecast !== null)).toBe(true);
  });

  it("trains Ridge + Holt ensemble when >= 21 days of sales history exist", () => {
    const dailyMap = buildDailySalesByProduct(initialDemoSales, 30, now);
    const avo = initialProducts[0]!;
    const history = dailyMap.get(avo.id) ?? [];
    const forecast14 = forecastProductDemand(avo, history, 14, 2, now);
    expect(forecast14.isBaselineOnly).toBe(false);
    expect(forecast14.modelUsed).toBe("ridge_gradient_ensemble");
    expect(forecast14.horizonDays).toBe(14);
    expect(forecast14.mae).not.toBeNull();
    expect(forecast14.recommendedReorderQty).toBeGreaterThan(0);
  });

  it("detects batch-level expiry risks and strictly blocks expired batches from promotion", () => {
    const risks = analyzeBatchExpiry(initialProducts, initialBatches, now);
    const expired = risks.find((r) => r.severity === "expired");
    const critical = risks.find((r) => r.severity === "critical_3d");
    expect(expired).toBeDefined();
    expect(expired?.canSellOrPromote).toBe(false);
    expect(expired?.recommendedDiscountPct).toBe(0);
    expect(critical).toBeDefined();
    expect(critical?.canSellOrPromote).toBe(true);
    expect(critical?.recommendedDiscountPct).toBeGreaterThan(0);
  });

  it("simulates smart discount scenarios and computes margin impact", () => {
    const cabbage = initialProducts[1]!; // Cabbage - Red (price 23)
    const sim = simulateDiscountScenario(cabbage, 20, 22, now);
    expect(sim.canPromote).toBe(true);
    expect(sim.discountedPrice).toBeCloseTo(18.4, 2);
    expect(sim.expectedRevenue).toBeGreaterThan(0);
    expect(sim.disclaimer).toContain("Estimated");

    const expiredBananaStem: Product = initialProducts[3]!; // Banana Stem - Diced (expired -1d)
    const blocked = simulateDiscountScenario(expiredBananaStem, 30, 22, now);
    expect(blocked.canPromote).toBe(false);
    expect(blocked.discountedPrice).toBe(0);
  });

  it("detects slow-moving dead stock items and calculates tied-up capital", () => {
    const dead = detectDeadStock(initialProducts, defaultBusinessSettings, now);
    expect(dead.length).toBeGreaterThan(0);
    expect(dead[0]!.capitalTiedUp).toBeGreaterThan(0);
  });

  it("runs complete store intelligence across products, batches, sales, and suppliers", () => {
    const report = runStoreIntelligence(
      initialProducts,
      initialBatches,
      initialDemoSales,
      initialSuppliers,
      defaultBusinessSettings,
      30,
      now,
    );
    expect(report.forecasts).toHaveLength(initialProducts.length);
    expect(report.expiryRisks.length).toBeGreaterThan(0);
    expect(report.insights.length).toBeGreaterThan(0);
  });

  it("keeps digital twin scenarios isolated from live inventory while calculating outcomes", () => {
    const avocado = initialProducts[0]!;
    const outcome = simulateDigitalTwin({
      product: avocado,
      discountPercent: 20,
      reorderQuantity: 18,
      demandMultiplier: 1.4,
      promotionDays: 7,
    });
    expect(outcome.projectedUnitsSold).toBeGreaterThan(0);
    expect(outcome.projectedEndStock).toBeLessThanOrEqual(avocado.stock + 18);
    expect(outcome.disclaimer).toContain("no live inventory");
    expect(avocado.stock).toBe(initialProducts[0]!.stock);
  });

  it("uses transaction data for anomalies and basket-affinity calculations", () => {
    const anomalies = detectDemandAnomalies(initialProducts, initialDemoSales);
    expect(anomalies.every((item) => Math.abs(item.deviationPercent) >= 25)).toBe(true);
    const affinities = mineProductAffinities(initialDemoSales);
    expect(affinities.length).toBeGreaterThan(0);
    expect(affinities[0]!.lift).toBeGreaterThan(0);
  });
});
