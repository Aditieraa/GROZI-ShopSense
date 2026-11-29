import type { InventoryBatch, Product, PurchaseOrder, Sale } from "@/lib/grozi-data";
import type { DeadStockItem, DemandAnomaly, ExpiryRiskItem } from "@/lib/ml-engine";

export type RecommendationPriority = "critical" | "high" | "medium" | "low";
export type RecommendationAction = "accept" | "reject" | "review";

export type EvidenceRecommendation = {
  id: string;
  title: string;
  explanation: string;
  supportingData: string[];
  estimatedImpact: number | null;
  impactLabel: string;
  priority: RecommendationPriority;
  confidence: number | null;
  actionRoute?: string;
};

export type AnonymousDemandSignal = {
  productLabel: string;
  category: string;
  period: "baseline" | "current";
  units: number;
  participantToken: string;
};

export type DemandPulse = {
  productLabel: string;
  category: string;
  participatingMerchants: number;
  baselineUnits: number;
  currentUnits: number;
  changePercent: number;
  direction: "rising" | "falling" | "steady";
  confidence: number;
};

/**
 * Privacy guard: signals with fewer than k distinct merchants are suppressed.
 * The output intentionally contains no merchant identifier or store-level volume.
 */
export function aggregateDemandPulse(
  signals: AnonymousDemandSignal[],
  minParticipants = 3,
): DemandPulse[] {
  const groups = new Map<
    string,
    { label: string; category: string; merchants: Set<string>; baseline: number; current: number }
  >();
  for (const signal of signals) {
    if (!signal.productLabel.trim() || !signal.participantToken || signal.units < 0) continue;
    const key = `${normaliseName(signal.productLabel)}|${normaliseName(signal.category)}`;
    const group = groups.get(key) ?? {
      label: signal.productLabel.trim(),
      category: signal.category.trim() || "Other",
      merchants: new Set<string>(),
      baseline: 0,
      current: 0,
    };
    group.merchants.add(signal.participantToken);
    if (signal.period === "current") group.current += signal.units;
    else group.baseline += signal.units;
    groups.set(key, group);
  }

  return [...groups.values()]
    .filter((group) => group.merchants.size >= minParticipants && group.baseline > 0)
    .map((group) => {
      const changePercent = +(((group.current - group.baseline) / group.baseline) * 100).toFixed(1);
      const direction: DemandPulse["direction"] =
        changePercent >= 12 ? "rising" : changePercent <= -12 ? "falling" : "steady";
      return {
        productLabel: group.label,
        category: group.category,
        participatingMerchants: group.merchants.size,
        baselineUnits: group.baseline,
        currentUnits: group.current,
        changePercent,
        direction,
        confidence: Math.min(
          90,
          Math.round(45 + group.merchants.size * 7 + Math.min(24, Math.abs(changePercent) / 3)),
        ),
      };
    })
    .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
}

export type ShelfBand = { band: number; emptyFraction: number; confidence: number };

/**
 * A deliberately conservative local image heuristic. It finds large low-detail/light regions;
 * it is not represented as product recognition and always requires merchant confirmation.
 */
export function estimateShelfGaps(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): ShelfBand[] {
  if (!width || !height || pixels.length < width * height * 4) return [];
  const bandCount = Math.min(6, Math.max(2, Math.floor(height / 80)));
  const bands: ShelfBand[] = [];
  for (let band = 0; band < bandCount; band += 1) {
    const startY = Math.floor((band * height) / bandCount);
    const endY = Math.floor(((band + 1) * height) / bandCount);
    let lowDetail = 0;
    let total = 0;
    for (let y = startY + 1; y < endY - 1; y += 3) {
      for (let x = 1; x < width - 1; x += 3) {
        const index = (y * width + x) * 4;
        const luminance =
          (pixels[index]! * 0.2126 + pixels[index + 1]! * 0.7152 + pixels[index + 2]! * 0.0722) /
          255;
        const nearby = ((pixels[index - 4]! + pixels[index + 4]!) / 2 - pixels[index]!) / 255;
        if (luminance > 0.72 && Math.abs(nearby) < 0.12) lowDetail += 1;
        total += 1;
      }
    }
    const emptyFraction = total ? +(lowDetail / total).toFixed(2) : 0;
    if (emptyFraction >= 0.28) {
      bands.push({
        band: band + 1,
        emptyFraction,
        confidence: Math.min(72, Math.round(35 + emptyFraction * 45)),
      });
    }
  }
  return bands;
}

export type WhatsAppOrderLine = {
  requestedName: string;
  quantity: number;
  productId: string | null;
  productName: string | null;
  status: "matched" | "unavailable" | "ambiguous";
  note?: string;
};

export type WhatsAppOrderDraft = {
  customerName: string;
  requests: string;
  lines: WhatsAppOrderLine[];
  source: "authorised_export" | "manual";
};

export function extractWhatsAppOrderDraft(
  text: string,
  products: Product[],
  source: WhatsAppOrderDraft["source"] = "manual",
): WhatsAppOrderDraft {
  const lines = text
    .split(/\r?\n|[,;]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const customerMatch = text.match(/(?:-|from:|customer:)\s*([A-Za-z][A-Za-z .'-]{1,50})/i);
  const orderLines: WhatsAppOrderLine[] = [];
  const unmatchedNotes: string[] = [];
  for (const rawLine of lines) {
    const match = rawLine.match(/(?:^|\s)(\d{1,3})\s*(?:x|×)?\s+(.+)/i);
    if (!match) {
      if (!/\d{1,2}[/:]\d{1,2}/.test(rawLine)) unmatchedNotes.push(rawLine);
      continue;
    }
    const quantity = Number(match[1]);
    const requestedName = match[2]!
      .replace(/\b(?:please|needed|need|kg|pcs?|packets?)\b/gi, "")
      .trim();
    if (!quantity || !requestedName) continue;
    const requestedKey = normaliseName(requestedName);
    const matches = products.filter((product) => {
      const productKey = normaliseName(product.name);
      return productKey.includes(requestedKey) || requestedKey.includes(productKey);
    });
    const exact = matches.filter((product) => product.stock >= quantity);
    if (exact.length === 1) {
      orderLines.push({
        requestedName,
        quantity,
        productId: exact[0]!.id,
        productName: exact[0]!.name,
        status: "matched",
      });
    } else if (matches.length > 1) {
      orderLines.push({
        requestedName,
        quantity,
        productId: null,
        productName: null,
        status: "ambiguous",
        note: "Choose the matching store item before confirming.",
      });
    } else {
      orderLines.push({
        requestedName,
        quantity,
        productId: matches[0]?.id ?? null,
        productName: matches[0]?.name ?? null,
        status: "unavailable",
        note: matches.length
          ? "Requested quantity exceeds available stock."
          : "No registered product matched.",
      });
    }
  }
  return {
    customerName: customerMatch?.[1]?.trim() || "WhatsApp customer",
    requests: unmatchedNotes.join(" · "),
    lines: orderLines,
    source,
  };
}

export type ReceivingLine = { productId: string; quantity: number; unitCost: number };
export type ReceivingDiscrepancy = {
  productId: string;
  productName: string;
  type: "missing" | "quantity" | "price" | "unexpected";
  detail: string;
  financialImpact: number;
  priority: RecommendationPriority;
};

export function compareReceiving(
  purchaseOrder: PurchaseOrder,
  delivery: ReceivingLine[],
  invoice: ReceivingLine[],
): ReceivingDiscrepancy[] {
  const expected = new Map(purchaseOrder.items.map((line) => [line.productId, line]));
  const productName = (id: string) => expected.get(id)?.productName ?? id;
  const discrepancies: ReceivingDiscrepancy[] = [];
  for (const expectedLine of purchaseOrder.items) {
    const delivered = delivery.find((line) => line.productId === expectedLine.productId);
    const invoiced = invoice.find((line) => line.productId === expectedLine.productId);
    if (!delivered) {
      discrepancies.push({
        productId: expectedLine.productId,
        productName: productName(expectedLine.productId),
        type: "missing",
        detail: `Ordered ${expectedLine.quantityOrdered}; no delivery line was supplied.`,
        financialImpact: +(expectedLine.quantityOrdered * expectedLine.unitCost).toFixed(2),
        priority: "critical",
      });
      continue;
    }
    if (!invoiced) {
      discrepancies.push({
        productId: expectedLine.productId,
        productName: productName(expectedLine.productId),
        type: "missing",
        detail: "No matching supplier invoice line was supplied for this ordered product.",
        financialImpact: 0,
        priority: "high",
      });
    }
    if (delivered.quantity !== expectedLine.quantityOrdered) {
      discrepancies.push({
        productId: expectedLine.productId,
        productName: productName(expectedLine.productId),
        type: "quantity",
        detail: `Ordered ${expectedLine.quantityOrdered}; delivery says ${delivered.quantity}.`,
        financialImpact: +(
          (expectedLine.quantityOrdered - delivered.quantity) *
          expectedLine.unitCost
        ).toFixed(2),
        priority: "high",
      });
    }
    if (invoiced && Math.abs(invoiced.unitCost - expectedLine.unitCost) > 0.009) {
      discrepancies.push({
        productId: expectedLine.productId,
        productName: productName(expectedLine.productId),
        type: "price",
        detail: `PO unit cost ₹${expectedLine.unitCost.toFixed(2)}; invoice says ₹${invoiced.unitCost.toFixed(2)}.`,
        financialImpact: +(
          (invoiced.unitCost - expectedLine.unitCost) *
          Math.min(delivered.quantity, expectedLine.quantityOrdered)
        ).toFixed(2),
        priority: invoiced.unitCost > expectedLine.unitCost ? "high" : "medium",
      });
    }
  }
  for (const line of delivery) {
    if (!expected.has(line.productId))
      discrepancies.push({
        productId: line.productId,
        productName: productName(line.productId),
        type: "unexpected",
        detail: "Delivered item is not in the selected purchase order.",
        financialImpact: +(line.quantity * line.unitCost).toFixed(2),
        priority: "high",
      });
  }
  for (const line of invoice) {
    if (!expected.has(line.productId)) {
      discrepancies.push({
        productId: line.productId,
        productName: productName(line.productId),
        type: "unexpected",
        detail: "Supplier invoice contains an item that is not in the selected purchase order.",
        financialImpact: +(line.quantity * line.unitCost).toFixed(2),
        priority: "high",
      });
    }
  }
  return discrepancies;
}

export type MarkdownStage = {
  dayWindow: string;
  discountPercent: number;
  sellingPrice: number;
  marginPercent: number;
  reason: string;
};

export function buildMarkdownLadder(
  product: Product,
  daysToExpiry: number | null,
  minMarginPercent: number,
): MarkdownStage[] {
  if (daysToExpiry !== null && daysToExpiry < 0) return [];
  const maxDiscountAtMarginFloor =
    product.price <= 0
      ? 0
      : Math.max(
          0,
          ((product.price - product.cost / (1 - minMarginPercent / 100)) / product.price) * 100,
        );
  const urgency =
    daysToExpiry === null
      ? 0
      : daysToExpiry <= 1
        ? 3
        : daysToExpiry <= 3
          ? 2
          : daysToExpiry <= 7
            ? 1
            : 0;
  const requested = [5 + urgency * 3, 10 + urgency * 5, 15 + urgency * 7];
  const windows = ["Monitor / 7+ days", "Act / 3–6 days", "Final in-date window / ≤2 days"];
  return requested.map((suggested, index) => {
    const discountPercent = +Math.min(suggested, maxDiscountAtMarginFloor).toFixed(1);
    const sellingPrice = +(product.price * (1 - discountPercent / 100)).toFixed(2);
    const marginPercent =
      sellingPrice > 0 ? +(((sellingPrice - product.cost) / sellingPrice) * 100).toFixed(1) : 0;
    return {
      dayWindow: windows[index]!,
      discountPercent,
      sellingPrice,
      marginPercent,
      reason:
        discountPercent < suggested
          ? "Capped at the minimum acceptable margin."
          : "Balances shelf-life urgency with recorded unit economics.",
    };
  });
}

export function analyseProfitLeaks(
  products: Product[],
  sales: Sale[],
  expiryRisks: ExpiryRiskItem[],
  deadStock: DeadStockItem[],
  supplierPriceChanges: ReceivingDiscrepancy[] = [],
): EvidenceRecommendation[] {
  const recommendations: EvidenceRecommendation[] = [];
  const expiryValue = expiryRisks.reduce((sum, risk) => sum + risk.purchaseValueAtRisk, 0);
  if (expiryValue > 0)
    recommendations.push({
      id: "profit-expiry",
      title: "Expiry capital at risk",
      explanation:
        "In-date batches close to expiry can become a full cost write-off if they are not sold before the date.",
      supportingData: [
        `${expiryRisks.length} batch(es) at risk`,
        `Purchase-value exposure ₹${expiryValue.toFixed(2)}`,
      ],
      estimatedImpact: +expiryValue.toFixed(2),
      impactLabel: "purchase value exposed",
      priority: "critical",
      confidence: 100,
      actionRoute: "/workspace/expiry",
    });
  const deadCapital = deadStock.reduce((sum, item) => sum + item.capitalTiedUp, 0);
  if (deadCapital > 0)
    recommendations.push({
      id: "profit-dead-stock",
      title: "Capital tied in slow stock",
      explanation:
        "These items have not moved at the expected rate; capital remains unavailable for faster-selling lines.",
      supportingData: [
        `${deadStock.length} slow-moving SKU(s)`,
        `Capital tied ₹${deadCapital.toFixed(2)}`,
      ],
      estimatedImpact: +deadCapital.toFixed(2),
      impactLabel: "capital tied",
      priority: "high",
      confidence: 82,
      actionRoute: "/workspace/insights",
    });
  const discountLeak = sales.reduce((sum, sale) => sum + sale.discountAmount, 0);
  if (discountLeak > 0)
    recommendations.push({
      id: "profit-discounts",
      title: "Discount spend needs review",
      explanation:
        "Recorded discounts reduced realised revenue. Compare them with incremental sell-through before repeating them.",
      supportingData: [
        `Recorded discount total ₹${discountLeak.toFixed(2)}`,
        `${sales.length} recorded sale(s) analysed`,
      ],
      estimatedImpact: +discountLeak.toFixed(2),
      impactLabel: "discounted revenue",
      priority: "medium",
      confidence: 100,
      actionRoute: "/workspace/analytics",
    });
  for (const issue of supplierPriceChanges.filter(
    (item) => item.type === "price" && item.financialImpact > 0,
  ))
    recommendations.push({
      id: `profit-price-${issue.productId}`,
      title: `Supplier price variance: ${issue.productName}`,
      explanation: issue.detail,
      supportingData: [
        "Compared purchase order to supplier invoice",
        `Variance ₹${issue.financialImpact.toFixed(2)}`,
      ],
      estimatedImpact: issue.financialImpact,
      impactLabel: "extra cost on this receipt",
      priority: issue.priority,
      confidence: 100,
      actionRoute: "/workspace/suppliers",
    });
  for (const product of products.filter(
    (item) => item.price > 0 && ((item.price - item.cost) / item.price) * 100 < 10,
  ))
    recommendations.push({
      id: `profit-margin-${product.id}`,
      title: `Low margin: ${product.name}`,
      explanation: "Current list price leaves less than 10% gross margin before overheads.",
      supportingData: [`Cost ₹${product.cost.toFixed(2)}`, `Price ₹${product.price.toFixed(2)}`],
      estimatedImpact: +(product.price - product.cost).toFixed(2),
      impactLabel: "gross profit per unit",
      priority: "medium",
      confidence: 100,
      actionRoute: "/workspace/inventory",
    });
  return recommendations.sort((a, b) => priorityScore(b.priority) - priorityScore(a.priority));
}

export function buildAutonomousBriefing(input: {
  expiryRisks: ExpiryRiskItem[];
  deadStock: DeadStockItem[];
  forecasts: Array<{
    productId: string;
    productName: string;
    recommendedReorderQty: number;
    daysUntilStockout: number | null;
    confidenceScore: number;
  }>;
  anomalies: DemandAnomaly[];
  profitLeaks: EvidenceRecommendation[];
  receivingIssues: ReceivingDiscrepancy[];
}): EvidenceRecommendation[] {
  const recommendations: EvidenceRecommendation[] = [];
  for (const forecast of input.forecasts
    .filter((item) => item.recommendedReorderQty > 0 && (item.daysUntilStockout ?? 99) <= 7)
    .slice(0, 4))
    recommendations.push({
      id: `brief-stockout-${forecast.productId}`,
      title: `Reorder ${forecast.productName}`,
      explanation:
        "Forecasted demand indicates that the current cover may run out before the next buying window.",
      supportingData: [
        `Recommended quantity ${forecast.recommendedReorderQty}`,
        `${forecast.daysUntilStockout ?? "Unknown"} day(s) until stockout`,
      ],
      estimatedImpact: null,
      impactLabel: "avoid stockout",
      priority: (forecast.daysUntilStockout ?? 99) <= 2 ? "critical" : "high",
      confidence: forecast.confidenceScore,
      actionRoute: "/workspace/forecast",
    });
  for (const anomaly of input.anomalies.slice(0, 3))
    recommendations.push({
      id: `brief-demand-${anomaly.productId}`,
      title: `Demand shift: ${anomaly.productName}`,
      explanation: anomaly.suggestedAction,
      supportingData: [
        `Baseline ${anomaly.baseline}/day`,
        `Actual ${anomaly.actual}/day`,
        `${anomaly.deviationPercent > 0 ? "+" : ""}${anomaly.deviationPercent}% deviation`,
      ],
      estimatedImpact: null,
      impactLabel: "monitor demand",
      priority: anomaly.risk === "high" ? "high" : "medium",
      confidence: Math.min(88, Math.max(55, Math.round(Math.abs(anomaly.deviationPercent)))),
      actionRoute: "/workspace/action-centre",
    });
  for (const issue of input.receivingIssues.slice(0, 3))
    recommendations.push({
      id: `brief-receipt-${issue.type}-${issue.productId}`,
      title: `Review receipt: ${issue.productName}`,
      explanation: issue.detail,
      supportingData: [
        "Supplier receiving check",
        `Variance ₹${Math.abs(issue.financialImpact).toFixed(2)}`,
      ],
      estimatedImpact: Math.abs(issue.financialImpact),
      impactLabel: "receipt variance",
      priority: issue.priority,
      confidence: 100,
      actionRoute: "/workspace/retail-intelligence",
    });
  return [...recommendations, ...input.profitLeaks.slice(0, 4)].sort(
    (a, b) => priorityScore(b.priority) - priorityScore(a.priority),
  );
}

function normaliseName(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function priorityScore(priority: RecommendationPriority) {
  return { critical: 4, high: 3, medium: 2, low: 1 }[priority];
}
