import {
  getExpiryDays,
  type BusinessSettings,
  type InventoryBatch,
  type Product,
  type Sale,
  type Supplier,
} from "@/lib/grozi-data";

export type DailySalePoint = {
  date: string; // YYYY-MM-DD
  quantity: number;
  revenue: number;
};

export type ForecastSeriesPoint = {
  label: string;
  date: string;
  actual: number | null;
  forecast: number | null;
  lowerBound: number | null;
  upperBound: number | null;
};

export type DemandForecastResult = {
  productId: string;
  productName: string;
  icon: string;
  currentStock: number;
  minStock: number;
  horizonDays: 7 | 14 | 30;
  predictedDemand: number;
  dailyRate: number;
  recommendedReorderQty: number;
  estimatedStockoutDate: string | null;
  daysUntilStockout: number | null;
  reorderPriority: "critical" | "high" | "medium" | "low";
  confidenceScore: number;
  mae: number | null;
  mape: number | null;
  modelUsed: "moving_average_baseline" | "holt_dow_smoothing" | "ridge_gradient_ensemble";
  isBaselineOnly: boolean;
  series: ForecastSeriesPoint[];
};

export type ExpiryRiskItem = {
  batchId: string;
  productId: string;
  productName: string;
  icon: string;
  unit: string;
  batchNumber: string;
  expiryDate: string;
  daysRemaining: number;
  severity: "expired" | "critical_3d" | "high_7d" | "watch_15d";
  quantityAtRisk: number;
  purchaseValueAtRisk: number;
  retailValueAtRisk: number;
  estimatedLoss: number;
  canSellOrPromote: boolean;
  recommendedDiscountPct: number;
  recommendedAction: string;
};

export type DiscountSimulation = {
  productId: string;
  canPromote: boolean;
  discountPercent: number;
  originalPrice: number;
  discountedPrice: number;
  availableStock: number;
  estimatedUnitsSold: number;
  expectedRevenue: number;
  estimatedGrossProfit: number;
  baselineMarginPct: number;
  discountedMarginPct: number;
  marginImpactPct: number;
  recommendedDiscountPct: number;
  reason: string;
  disclaimer: string;
};

export type DeadStockItem = {
  productId: string;
  productName: string;
  icon: string;
  category: string;
  quantityRemaining: number;
  unsoldDays: number;
  capitalTiedUp: number;
  potentialLoss: number;
  recommendedAction: string;
};

export type GeneratedInsight = {
  id: string;
  productId?: string;
  insightType:
    "demand_signal" | "reorder" | "expiry_rescue" | "discount" | "dead_stock" | "store_pulse";
  priority: "critical" | "high" | "medium" | "low";
  title: string;
  summary: string;
  actionLabel: string;
  actionRoute: string;
  confidenceScore: number;
};

export type TwinScenarioInput = {
  product: Product;
  discountPercent: number;
  reorderQuantity: number;
  demandMultiplier: number;
  promotionDays: number;
};

export type TwinScenarioResult = {
  projectedUnitsSold: number;
  projectedEndStock: number;
  projectedRevenue: number;
  projectedGrossProfit: number;
  stockHealth: "healthy" | "low" | "stockout";
  disclaimer: string;
};

export type DemandAnomaly = {
  productId: string;
  productName: string;
  icon: string;
  baseline: number;
  actual: number;
  deviationPercent: number;
  risk: "high" | "medium" | "low";
  suggestedAction: string;
};

export type ProductAffinity = {
  productA: string;
  productB: string;
  support: number;
  confidence: number;
  lift: number;
  suggestedBundle: string;
};

/** Deterministic what-if model; it never persists a scenario or changes live stock. */
export function simulateDigitalTwin(input: TwinScenarioInput): TwinScenarioResult {
  const { product, discountPercent, reorderQuantity, demandMultiplier, promotionDays } = input;
  const startingStock = Math.max(0, product.stock + Math.max(0, reorderQuantity));
  const discount = Math.min(70, Math.max(0, discountPercent));
  const demandLift = Math.max(0.2, Math.min(3, demandMultiplier)) * (1 + (discount / 100) * 1.2);
  const expectedDemand = Math.max(0, (product.sold7 / 7) * Math.max(1, promotionDays) * demandLift);
  const projectedUnitsSold = Math.min(startingStock, Math.round(expectedDemand));
  const sellingPrice = product.price * (1 - discount / 100);
  const projectedEndStock = startingStock - projectedUnitsSold;
  return {
    projectedUnitsSold,
    projectedEndStock,
    projectedRevenue: +(sellingPrice * projectedUnitsSold).toFixed(2),
    projectedGrossProfit: +((sellingPrice - product.cost) * projectedUnitsSold).toFixed(2),
    stockHealth:
      projectedEndStock === 0
        ? "stockout"
        : projectedEndStock <= product.minStock
          ? "low"
          : "healthy",
    disclaimer:
      "Scenario estimate only. It uses recorded velocity and selected assumptions; no live inventory, pricing, or purchase order was changed.",
  };
}

/** Compares the latest week with the preceding history; skips products lacking sufficient observations. */
export function detectDemandAnomalies(products: Product[], sales: Sale[]): DemandAnomaly[] {
  const history = buildDailySalesByProduct(sales, 28);
  const anomalies: DemandAnomaly[] = [];
  for (const product of products) {
    const points = history.get(product.id) ?? [];
    if (points.length < 14) continue;
    const recent = points.slice(-7).reduce((sum, point) => sum + point.quantity, 0) / 7;
    const baseline =
      points.slice(-28, -7).reduce((sum, point) => sum + point.quantity, 0) /
      Math.max(1, points.slice(-28, -7).length);
    if (baseline < 0.2) continue;
    const deviationPercent = +(((recent - baseline) / baseline) * 100).toFixed(1);
    if (Math.abs(deviationPercent) < 25) continue;
    const risk: DemandAnomaly["risk"] =
      Math.abs(deviationPercent) >= 55
        ? "high"
        : Math.abs(deviationPercent) >= 40
          ? "medium"
          : "low";
    anomalies.push({
      productId: product.id,
      productName: product.name,
      icon: product.icon,
      baseline: +baseline.toFixed(1),
      actual: +recent.toFixed(1),
      deviationPercent,
      risk,
      suggestedAction:
        deviationPercent > 0
          ? "Check cover and bring forward a replenishment order."
          : "Pause reordering and inspect shelf placement or price changes.",
    });
  }
  return anomalies.sort((a, b) => Math.abs(b.deviationPercent) - Math.abs(a.deviationPercent));
}

/** Transaction-level market basket analysis. Results require at least three recorded transactions. */
export function mineProductAffinities(sales: Sale[]): ProductAffinity[] {
  if (sales.length < 3) return [];
  const single = new Map<string, number>();
  const pairs = new Map<string, { count: number; names: [string, string] }>();
  for (const sale of sales) {
    const unique = [...new Map(sale.items.map((item) => [item.productId, item])).values()];
    unique.forEach((item) => single.set(item.productName, (single.get(item.productName) ?? 0) + 1));
    for (let i = 0; i < unique.length; i++)
      for (let j = i + 1; j < unique.length; j++) {
        const a = unique[i]!;
        const b = unique[j]!;
        const names: [string, string] = [a.productName, b.productName].sort() as [string, string];
        const key = names.join("::");
        const current = pairs.get(key) ?? { count: 0, names };
        current.count += 1;
        pairs.set(key, current);
      }
  }
  return [...pairs.values()]
    .map(({ count, names }) => {
      const support = count / sales.length;
      const confidence = count / Math.max(1, single.get(names[0]) ?? 1);
      const probabilityB = (single.get(names[1]) ?? 0) / sales.length;
      return {
        productA: names[0],
        productB: names[1],
        support: +(support * 100).toFixed(1),
        confidence: +(confidence * 100).toFixed(1),
        lift: +(confidence / Math.max(0.01, probabilityB)).toFixed(2),
        suggestedBundle: `${names[0]} + ${names[1]} neighbourhood bundle`,
      };
    })
    .filter((pair) => pair.support >= 5)
    .sort((a, b) => b.lift - a.lift)
    .slice(0, 6);
}

export function calculateGreenImpact(expiryRisks: ExpiryRiskItem[], rescuedValue: number) {
  const eligible = expiryRisks.filter((risk) => risk.canSellOrPromote);
  const rescuedUnits = eligible.reduce((sum, risk) => sum + risk.quantityAtRisk, 0);
  return {
    estimatedRescuedUnits: rescuedUnits,
    estimatedValueSaved: +rescuedValue.toFixed(2),
    atRiskUnits: expiryRisks.reduce((sum, risk) => sum + risk.quantityAtRisk, 0),
    basis:
      "Estimate based on current in-date expiry-risk batches and saved campaign projections; not a measured waste audit.",
  };
}

/** Aggregates historical daily sales quantities per product from Sales records. */
export function buildDailySalesByProduct(
  sales: Sale[],
  daysBack = 30,
  now = new Date(),
): Map<string, DailySalePoint[]> {
  const result = new Map<string, Map<string, DailySalePoint>>();
  const dateKeys: string[] = [];
  for (let i = daysBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    dateKeys.push(d.toISOString().slice(0, 10));
  }

  for (const sale of sales) {
    const dayKey = sale.soldAt.slice(0, 10);
    for (const item of sale.items) {
      let byDate = result.get(item.productId);
      if (!byDate) {
        byDate = new Map(dateKeys.map((date) => [date, { date, quantity: 0, revenue: 0 }]));
        result.set(item.productId, byDate);
      }
      const existing = byDate.get(dayKey);
      if (existing) {
        existing.quantity += item.quantity;
        existing.revenue += item.lineTotal;
      }
    }
  }

  const normalized = new Map<string, DailySalePoint[]>();
  for (const [productId, byDate] of result.entries()) {
    normalized.set(
      productId,
      dateKeys.map((d) => byDate.get(d) ?? { date: d, quantity: 0, revenue: 0 }),
    );
  }
  return normalized;
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const aug = A.map((row, i) => [...row, b[i]!]);

  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r]![col]!) > Math.abs(aug[pivot]![col]!)) pivot = r;
    }
    [aug[col], aug[pivot]] = [aug[pivot]!, aug[col]!];
    const diag = aug[col]![col]!;
    if (Math.abs(diag) < 1e-8) continue;

    for (let c = col; c <= n; c++) aug[col]![c]! /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r]![col]!;
      for (let c = col; c <= n; c++) aug[r]![c]! -= factor * aug[col]![c]!;
    }
  }
  return aug.map((row) => row[n]!);
}

function fitRidgeTrend(
  values: number[],
  dates: string[],
): { predictNext: (stepOffset: number, date: Date) => number } {
  const features: number[][] = [];
  const targets: number[] = [];
  for (let i = 7; i < values.length; i++) {
    const d = new Date(`${dates[i]}T00:00:00`);
    const isWeekend = d.getDay() === 0 || d.getDay() === 5 || d.getDay() === 6 ? 1 : 0;
    const lag1 = values[i - 1] ?? 0;
    const lag7 = values[i - 7] ?? 0;
    const roll7 = values.slice(i - 7, i).reduce((s, v) => s + v, 0) / 7;
    features.push([1, lag1, lag7, roll7, isWeekend]);
    targets.push(values[i] ?? 0);
  }

  if (features.length < 7) {
    const avg = values.reduce((s, v) => s + v, 0) / Math.max(1, values.length);
    return { predictNext: () => avg };
  }

  const p = 5;
  const XtX = Array.from({ length: p }, () => Array(p).fill(0));
  const Xty = Array(p).fill(0);
  const lambda = 1.5;

  for (let i = 0; i < features.length; i++) {
    const row = features[i]!;
    const y = targets[i]!;
    for (let j = 0; j < p; j++) {
      Xty[j] += row[j]! * y;
      for (let k = 0; k < p; k++) {
        XtX[j]![k] += row[j]! * row[k]!;
      }
    }
  }
  for (let j = 1; j < p; j++) XtX[j]![j] += lambda;

  const weights = solveLinearSystem(XtX, Xty);
  const tail = [...values];

  return {
    predictNext: (stepOffset: number, date: Date) => {
      const idx = tail.length + stepOffset;
      const lag1 = idx - 1 < tail.length ? tail[idx - 1]! : tail[tail.length - 1]!;
      const lag7 = idx - 7 < tail.length ? tail[idx - 7]! : tail[Math.max(0, tail.length - 7)]!;
      const roll7 = tail.slice(-7).reduce((s, v) => s + v, 0) / Math.min(7, tail.length);
      const isWeekend = date.getDay() === 0 || date.getDay() === 5 || date.getDay() === 6 ? 1 : 0;
      const pred =
        weights[0]! +
        weights[1]! * lag1 +
        weights[2]! * lag7 +
        weights[3]! * roll7 +
        weights[4]! * isWeekend;
      return Math.max(0, pred);
    },
  };
}

/**
 * Forecasts product demand for 7, 14, or 30 days using:
 * - Statistical moving average baseline when historical points < 7
 * - Holt double exponential smoothing + day-of-week seasonality for 7..20 days
 * - Ridge autoregressive + Holt ensemble when >= 21 days of data exist
 */
export function forecastProductDemand(
  product: Product,
  history: DailySalePoint[],
  horizonDays: 7 | 14 | 30,
  supplierLeadDays = 2,
  now = new Date(),
): DemandForecastResult {
  const nonZeroDays = history.filter((h) => h.quantity > 0).length;
  const fallbackDailyRate = Math.max(0.15, (product.sold7 || 0) / 7);

  let modelUsed: DemandForecastResult["modelUsed"] = "moving_average_baseline";
  let isBaselineOnly = true;
  let mae: number | null = null;
  let mape: number | null = null;
  let confidenceScore = 62;

  // Build smoothed daily baseline + day-of-week multipliers
  const dowTotals = Array(7).fill(0);
  const dowCounts = Array(7).fill(0);
  history.forEach((pt) => {
    const dow = new Date(`${pt.date}T00:00:00`).getDay();
    dowTotals[dow] += pt.quantity;
    dowCounts[dow] += 1;
  });
  const overallMean =
    history.length > 0
      ? history.reduce((s, h) => s + h.quantity, 0) / history.length
      : fallbackDailyRate;
  const effectiveMean = overallMean > 0.05 ? overallMean : fallbackDailyRate;

  const dowFactor = dowTotals.map((tot, dow) => {
    if (dowCounts[dow] === 0 || effectiveMean <= 0) return 1;
    const raw = tot / dowCounts[dow]! / effectiveMean;
    return Math.min(1.6, Math.max(0.6, raw));
  });

  // Holt Double Exponential Smoothing on deseasonalized history
  let level = effectiveMean;
  let trend = 0;
  const alpha = 0.32;
  const beta = 0.12;
  const values = history.map((h) => h.quantity);

  if (nonZeroDays >= 7 && values.length >= 7) {
    isBaselineOnly = false;
    modelUsed =
      values.length >= 21 && nonZeroDays >= 14 ? "ridge_gradient_ensemble" : "holt_dow_smoothing";

    const deseasonalized = history.map((pt) => {
      const dow = new Date(`${pt.date}T00:00:00`).getDay();
      return pt.quantity / (dowFactor[dow] ?? 1);
    });
    level = deseasonalized[0] ?? effectiveMean;
    trend =
      (deseasonalized[Math.min(6, deseasonalized.length - 1)]! - level) /
      Math.max(1, Math.min(6, deseasonalized.length - 1));

    const holdoutStart = Math.max(3, deseasonalized.length - 5);
    const errs: number[] = [];
    const pctErrs: number[] = [];

    for (let i = 1; i < deseasonalized.length; i++) {
      const prevLevel = level;
      const prevTrend = trend;
      const forecastStep = Math.max(
        0,
        (prevLevel + prevTrend) *
          (dowFactor[new Date(`${history[i]!.date}T00:00:00`).getDay()] ?? 1),
      );
      if (i >= holdoutStart) {
        const actual = values[i]!;
        errs.push(Math.abs(actual - forecastStep));
        if (actual > 0) pctErrs.push(Math.abs(actual - forecastStep) / actual);
      }
      level = alpha * deseasonalized[i]! + (1 - alpha) * (prevLevel + prevTrend);
      trend = beta * (level - prevLevel) + (1 - beta) * prevTrend;
    }

    mae = errs.length ? +(errs.reduce((s, e) => s + e, 0) / errs.length).toFixed(2) : null;
    mape = pctErrs.length
      ? +((pctErrs.reduce((s, e) => s + e, 0) / pctErrs.length) * 100).toFixed(1)
      : null;
    const errorPenalty = mape !== null ? Math.min(35, mape * 0.45) : 12;
    const dataBonus = Math.min(14, nonZeroDays * 0.5);
    confidenceScore = Math.round(Math.max(52, Math.min(94, 86 + dataBonus - errorPenalty)));
  } else {
    // Insufficient data: keep conservative baseline and label clearly
    const recentWeighted =
      values.length >= 3
        ? (values.slice(-3).reduce((s, v) => s + v, 0) / 3) * 0.65 + fallbackDailyRate * 0.35
        : fallbackDailyRate;
    level = recentWeighted;
    trend = 0;
    confidenceScore = nonZeroDays >= 3 ? 66 : 55;
  }

  const ridgeModel =
    modelUsed === "ridge_gradient_ensemble"
      ? fitRidgeTrend(
          values,
          history.map((h) => h.date),
        )
      : null;

  const series: ForecastSeriesPoint[] = [];
  // Include last 7 actual days for chart context
  const recentHistory = history.slice(-7);
  for (const pt of recentHistory) {
    series.push({
      label: pt.date.slice(5),
      date: pt.date,
      actual: +pt.quantity.toFixed(1),
      forecast: null,
      lowerBound: null,
      upperBound: null,
    });
  }

  let totalPredicted = 0;
  for (let step = 1; step <= horizonDays; step++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + step);
    const dateStr = d.toISOString().slice(0, 10);
    const holtPred = Math.max(
      0,
      (level + Math.min(trend * step, level * 0.35)) * (dowFactor[d.getDay()] ?? 1),
    );
    const ridgePred = ridgeModel ? ridgeModel.predictNext(step - 1, d) : holtPred;
    const blended =
      modelUsed === "ridge_gradient_ensemble" ? holtPred * 0.6 + ridgePred * 0.4 : holtPred;
    const stepVal = +Math.max(0.1, blended).toFixed(2);
    totalPredicted += stepVal;

    const spread = stepVal * (isBaselineOnly ? 0.32 : 0.18 + step * 0.005);
    series.push({
      label: dateStr.slice(5),
      date: dateStr,
      actual: null,
      forecast: +stepVal.toFixed(1),
      lowerBound: +Math.max(0, stepVal - spread).toFixed(1),
      upperBound: +(stepVal + spread).toFixed(1),
    });
  }

  const dailyRate = +(totalPredicted / horizonDays).toFixed(2);
  const daysUntilStockout =
    product.stock <= 0
      ? 0
      : dailyRate > 0
        ? Math.max(0, Math.floor(product.stock / dailyRate))
        : null;

  let estimatedStockoutDate: string | null = null;
  if (daysUntilStockout !== null) {
    const so = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilStockout);
    estimatedStockoutDate = so.toISOString().slice(0, 10);
  }

  const coverDays = supplierLeadDays + Math.min(14, horizonDays);
  const targetStock = Math.max(product.minStock * 2, Math.ceil(dailyRate * coverDays));
  const recommendedReorderQty = Math.max(0, targetStock - product.stock);

  let reorderPriority: DemandForecastResult["reorderPriority"] = "low";
  if (product.stock <= 0 || (daysUntilStockout !== null && daysUntilStockout <= supplierLeadDays)) {
    reorderPriority = "critical";
  } else if (
    product.stock <= product.minStock ||
    (daysUntilStockout !== null && daysUntilStockout <= supplierLeadDays + 3)
  ) {
    reorderPriority = "high";
  } else if (recommendedReorderQty > 0) {
    reorderPriority = "medium";
  }

  return {
    productId: product.id,
    productName: product.name,
    icon: product.icon,
    currentStock: product.stock,
    minStock: product.minStock,
    horizonDays,
    predictedDemand: Math.round(totalPredicted),
    dailyRate,
    recommendedReorderQty,
    estimatedStockoutDate,
    daysUntilStockout,
    reorderPriority,
    confidenceScore,
    mae,
    mape,
    modelUsed,
    isBaselineOnly,
    series,
  };
}

/** Batch-level intelligent expiry monitoring engine. Never recommends selling expired batches. */
export function analyzeBatchExpiry(
  products: Product[],
  batches: InventoryBatch[],
  now = new Date(),
): ExpiryRiskItem[] {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const items: ExpiryRiskItem[] = [];
  const productsWithBatches = new Set<string>();

  for (const batch of batches) {
    if (batch.quantity <= 0 || batch.status === "discarded" || batch.status === "exhausted")
      continue;
    productsWithBatches.add(batch.productId);
    const product = productMap.get(batch.productId);
    if (!product || !batch.expiryDate) continue;

    const days = getExpiryDays(batch.expiryDate, now);
    if (days === null || days > 15) continue;

    const severity: ExpiryRiskItem["severity"] =
      days < 0 ? "expired" : days <= 3 ? "critical_3d" : days <= 7 ? "high_7d" : "watch_15d";
    const canSellOrPromote = days >= 0;
    const purchaseValueAtRisk = +(batch.quantity * batch.purchasePrice).toFixed(2);
    const retailValueAtRisk = +(batch.quantity * product.price).toFixed(2);
    const recommendedDiscountPct = !canSellOrPromote
      ? 0
      : days <= 1
        ? 35
        : days <= 3
          ? 25
          : days <= 7
            ? 15
            : 10;
    const recommendedAction = !canSellOrPromote
      ? "Expired — remove from shelves and record write-off. Do not sell."
      : days <= 3
        ? `Launch ${recommendedDiscountPct}% same-day rescue offer via WhatsApp & in-store display.`
        : days <= 7
          ? `Feature in a ${recommendedDiscountPct}% neighborhood bundle to accelerate sell-through.`
          : "Monitor velocity; prioritize FEFO front-shelf placement.";

    items.push({
      batchId: batch.id,
      productId: product.id,
      productName: product.name,
      icon: product.icon,
      unit: product.unit,
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      daysRemaining: days,
      severity,
      quantityAtRisk: batch.quantity,
      purchaseValueAtRisk,
      retailValueAtRisk,
      estimatedLoss: !canSellOrPromote
        ? purchaseValueAtRisk
        : +(purchaseValueAtRisk * 0.45).toFixed(2),
      canSellOrPromote,
      recommendedDiscountPct,
      recommendedAction,
    });
  }

  // Fallback for products without batch rows that have an expiryDate
  for (const product of products) {
    if (productsWithBatches.has(product.id) || !product.expiryDate || product.stock <= 0) continue;
    const days = getExpiryDays(product.expiryDate, now);
    if (days === null || days > 15) continue;
    const severity: ExpiryRiskItem["severity"] =
      days < 0 ? "expired" : days <= 3 ? "critical_3d" : days <= 7 ? "high_7d" : "watch_15d";
    const canSellOrPromote = days >= 0;
    const purchaseValueAtRisk = +(product.stock * product.cost).toFixed(2);
    const recommendedDiscountPct = !canSellOrPromote
      ? 0
      : days <= 1
        ? 35
        : days <= 3
          ? 25
          : days <= 7
            ? 15
            : 10;

    items.push({
      batchId: `prod-${product.id}`,
      productId: product.id,
      productName: product.name,
      icon: product.icon,
      unit: product.unit,
      batchNumber: `${product.sku}-MAIN`,
      expiryDate: product.expiryDate,
      daysRemaining: days,
      severity,
      quantityAtRisk: product.stock,
      purchaseValueAtRisk,
      retailValueAtRisk: +(product.stock * product.price).toFixed(2),
      estimatedLoss: !canSellOrPromote
        ? purchaseValueAtRisk
        : +(purchaseValueAtRisk * 0.45).toFixed(2),
      canSellOrPromote,
      recommendedDiscountPct,
      recommendedAction: !canSellOrPromote
        ? "Expired — remove from shelves and record write-off. Do not sell."
        : `Consider a ${recommendedDiscountPct}% rescue discount while in-date.`,
    });
  }

  return items.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

/** Smart Discount Optimisation & What-If Simulator (estimates clearly marked). */
export function simulateDiscountScenario(
  product: Product,
  discountPercent: number,
  targetMarginPct = 20,
  now = new Date(),
): DiscountSimulation {
  const days = getExpiryDays(product.expiryDate, now);
  if (days !== null && days < 0) {
    return {
      productId: product.id,
      canPromote: false,
      discountPercent: 0,
      originalPrice: product.price,
      discountedPrice: 0,
      availableStock: product.stock,
      estimatedUnitsSold: 0,
      expectedRevenue: 0,
      estimatedGrossProfit: 0,
      baselineMarginPct: 0,
      discountedMarginPct: 0,
      marginImpactPct: 0,
      recommendedDiscountPct: 0,
      reason: "Expired items cannot be promoted or sold.",
      disclaimer: "Safety rule enforced: expired inventory is blocked from promotion.",
    };
  }

  const dailyVelocity = Math.max(0.2, product.sold7 / 7);
  const windowDays = days !== null ? Math.max(1, Math.min(7, days + 1)) : 7;
  const baselineDemand = dailyVelocity * windowDays;

  // Recommend optimal discount balancing clearance urgency & margin floor
  const maxMarginDiscount =
    product.price > 0
      ? Math.max(
          5,
          Math.floor(
            (((product.price - product.cost * (1 + targetMarginPct / 100)) / product.price) * 100) /
              5,
          ) * 5,
        )
      : 15;
  const urgencyDiscount =
    days !== null && days <= 1
      ? 35
      : days !== null && days <= 3
        ? 25
        : days !== null && days <= 7
          ? 15
          : 10;
  const recommendedDiscountPct = Math.min(
    50,
    Math.max(
      5,
      days !== null && days <= 3 ? urgencyDiscount : Math.min(urgencyDiscount, maxMarginDiscount),
    ),
  );

  const clampedDiscount = Math.min(70, Math.max(0, discountPercent));
  const discountedPrice = +(product.price * (1 - clampedDiscount / 100)).toFixed(2);
  // Conservative price elasticity lift model
  const elasticityLift = 1 + 1.35 * (clampedDiscount / 100);
  const estimatedUnitsSold = Math.min(
    product.stock,
    Math.max(1, Math.round(baselineDemand * elasticityLift)),
  );
  const expectedRevenue = +(discountedPrice * estimatedUnitsSold).toFixed(2);
  const estimatedGrossProfit = +((discountedPrice - product.cost) * estimatedUnitsSold).toFixed(2);
  const baselineMarginPct =
    product.price > 0 ? +(((product.price - product.cost) / product.price) * 100).toFixed(1) : 0;
  const discountedMarginPct =
    discountedPrice > 0
      ? +(((discountedPrice - product.cost) / discountedPrice) * 100).toFixed(1)
      : 0;

  return {
    productId: product.id,
    canPromote: true,
    discountPercent: clampedDiscount,
    originalPrice: product.price,
    discountedPrice,
    availableStock: product.stock,
    estimatedUnitsSold,
    expectedRevenue,
    estimatedGrossProfit,
    baselineMarginPct,
    discountedMarginPct,
    marginImpactPct: +(discountedMarginPct - baselineMarginPct).toFixed(1),
    recommendedDiscountPct,
    reason:
      days !== null && days <= 3
        ? `Expiring in ${days} day(s) — prioritize clearing ${product.stock} ${product.unit} with ${recommendedDiscountPct}% rescue discount.`
        : `Estimated lift clears ~${estimatedUnitsSold} of ${product.stock} ${product.unit} while maintaining ${discountedMarginPct}% margin.`,
    disclaimer:
      "Estimated projection based on historical velocity & conservative elasticity. Sales outcomes are not guaranteed.",
  };
}

/** Dead stock detection for slow/unsold inventory over configurable deadStockDays. */
export function detectDeadStock(
  products: Product[],
  settings: Pick<BusinessSettings, "deadStockDays"> = { deadStockDays: 21 },
  now = new Date(),
): DeadStockItem[] {
  const items: DeadStockItem[] = [];
  for (const product of products) {
    if (product.stock <= 0) continue;
    const expiryDays = getExpiryDays(product.expiryDate, now);
    if (expiryDays !== null && expiryDays < 0) continue; // Handled by expired batch loss

    let unsoldDays = 0;
    if (product.lastSoldAt) {
      unsoldDays = Math.max(
        0,
        Math.floor((now.getTime() - new Date(product.lastSoldAt).getTime()) / 86_400_000),
      );
    } else if ((product.sold30 ?? product.sold7) <= 7 && product.stock >= product.minStock * 2) {
      unsoldDays = settings.deadStockDays + 3;
    }

    if (
      unsoldDays >= settings.deadStockDays ||
      (product.sold7 <= 5 && product.stock > product.minStock * 2.2)
    ) {
      const capitalTiedUp = +(product.stock * product.cost).toFixed(2);
      const effectiveUnsold = Math.max(unsoldDays, settings.deadStockDays);
      items.push({
        productId: product.id,
        productName: product.name,
        icon: product.icon,
        category: product.category,
        quantityRemaining: product.stock,
        unsoldDays: effectiveUnsold,
        capitalTiedUp,
        potentialLoss: +(capitalTiedUp * 0.35).toFixed(2),
        recommendedAction:
          product.stock > product.minStock * 3
            ? "Run a 15–20% bundle promotion and pause reorders until stock normalizes."
            : "Feature near checkout display and review supplier minimum order quantities.",
      });
    }
  }
  return items.sort((a, b) => b.capitalTiedUp - a.capitalTiedUp);
}

/** Runs complete store intelligence pass for Overview, Insights, Forecast, and Alerts. */
export function runStoreIntelligence(
  products: Product[],
  batches: InventoryBatch[],
  sales: Sale[],
  suppliers: Supplier[],
  settings: BusinessSettings,
  horizonDays: 7 | 14 | 30 = 30,
  now = new Date(),
) {
  const dailyMap = buildDailySalesByProduct(sales, 30, now);
  const supplierMap = new Map(suppliers.map((s) => [s.id, s]));

  const forecasts = products.map((product) => {
    const history = dailyMap.get(product.id) ?? [];
    const leadDays = supplierMap.get(product.supplierId)?.leadDays ?? 2;
    return forecastProductDemand(product, history, horizonDays, leadDays, now);
  });

  const expiryRisks = analyzeBatchExpiry(products, batches, now);
  const deadStock = detectDeadStock(products, settings, now);

  const insights: GeneratedInsight[] = [];

  const urgentReorders = forecasts
    .filter((f) => f.reorderPriority === "critical" || f.reorderPriority === "high")
    .sort((a, b) => (a.daysUntilStockout ?? 99) - (b.daysUntilStockout ?? 99));

  if (urgentReorders.length > 0) {
    const top = urgentReorders[0]!;
    insights.push({
      id: "ins-reorder",
      productId: top.productId,
      insightType: "reorder",
      priority: top.reorderPriority,
      title: `${urgentReorders.length} product(s) need restocking soon`,
      summary: `${top.productName} has ${top.currentStock} left (~${top.daysUntilStockout ?? 1} day(s) of cover). Suggested reorder: ${top.recommendedReorderQty} units.`,
      actionLabel: "See reorder plan",
      actionRoute: "/workspace/forecast",
      confidenceScore: top.confidenceScore,
    });
  }

  const sym = "₹";
  const promotableExpiry = expiryRisks.filter((e) => e.canSellOrPromote && e.daysRemaining <= 7);
  if (promotableExpiry.length > 0) {
    const rescueValue = +promotableExpiry.reduce((s, e) => s + e.purchaseValueAtRisk, 0).toFixed(2);
    insights.push({
      id: "ins-expiry",
      productId: promotableExpiry[0]!.productId,
      insightType: "expiry_rescue",
      priority: promotableExpiry.some((e) => e.severity === "critical_3d") ? "critical" : "high",
      title: `${promotableExpiry.length} in-date batch(es) eligible for rescue offers`,
      summary: `${sym}${rescueValue.toFixed(0)} in purchase value expires within 7 days. Launch a ${promotableExpiry[0]!.recommendedDiscountPct}% offer on ${promotableExpiry[0]!.productName}.`,
      actionLabel: "Open rescue engine",
      actionRoute: "/workspace/expiry",
      confidenceScore: 91,
    });
  }

  if (deadStock.length > 0) {
    const topDead = deadStock[0]!;
    insights.push({
      id: "ins-dead",
      productId: topDead.productId,
      insightType: "dead_stock",
      priority: "medium",
      title: `${topDead.productName} is slow-moving (${topDead.unsoldDays}d)`,
      summary: `${topDead.quantityRemaining} units tying up ${sym}${topDead.capitalTiedUp.toFixed(2)} in capital. ${topDead.recommendedAction}`,
      actionLabel: "Build local offer",
      actionRoute: "/workspace/promotions",
      confidenceScore: 82,
    });
  }

  return {
    forecasts,
    expiryRisks,
    deadStock,
    insights,
  };
}
