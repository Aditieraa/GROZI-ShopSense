import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import {
  callGroqChat,
  checkRateLimit,
  corsHeaders,
  jsonResponse,
  requireBusinessMember,
} from "../_shared/auth.ts";

type Intent =
  | "reorder"
  | "expiry"
  | "dead_stock"
  | "risk_value"
  | "discounts"
  | "top_sellers"
  | "store_performance"
  | "stock_requirements"
  | "general";

function detectIntent(query: string): Intent {
  const q = query.toLowerCase();
  if (/reorder|restock|buy|order today|low stock|out of stock/.test(q)) return "reorder";
  if (/expir|spoil|shelf life|rescue|perish/.test(q)) return "expiry";
  if (/not selling|dead stock|slow|unsold|stagnant/.test(q)) return "dead_stock";
  if (/value at risk|how much.*risk|loss/.test(q)) return "risk_value";
  if (/discount|promo|markdown|offer|clear/.test(q)) return "discounts";
  if (/best.?selling|top.?sell|popular|fast/.test(q)) return "top_sellers";
  if (/perform|revenue|profit|sales|how is my store/.test(q)) return "store_performance";
  if (/requirement|forecast|demand|expect/.test(q)) return "stock_requirements";
  return "general";
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const { businessId, query, sessionId } = await req.json();
    if (!businessId || !query || typeof query !== "string") {
      return jsonResponse({ error: "businessId and query are required." }, 400);
    }

    const auth = await requireBusinessMember(req, businessId);
    if (auth instanceof Response) return auth;
    const { supabase, userId } = auth;

    if (!checkRateLimit(`copilot:${userId}`, 25, 60_000)) {
      return jsonResponse(
        { error: "Rate limit exceeded. Please wait a minute before asking again." },
        429,
      );
    }

    const intent = detectIntent(query);

    // Controlled, parameterized read-only queries scoped to authorized businessId
    const [bizRes, prodRes, batchRes, salesRes, forecastRes] = await Promise.all([
      supabase.from("businesses").select("name, category, city").eq("id", businessId).single(),
      supabase
        .from("products")
        .select(
          "id, name, sku, category_name, stock_quantity, min_stock_threshold, purchase_price, selling_price, unit",
        )
        .eq("business_id", businessId)
        .eq("is_active", true),
      supabase
        .from("v_batch_expiry_risk")
        .select(
          "product_name, batch_number, quantity, expiry_date, days_remaining, purchase_value_at_risk, risk_tier",
        )
        .eq("business_id", businessId)
        .order("days_remaining", { ascending: true }),
      supabase
        .from("sale_items")
        .select("product_name, quantity, line_total, line_cogs, created_at")
        .eq("business_id", businessId)
        .gte("created_at", new Date(Date.now() - 30 * 86_400_000).toISOString()),
      supabase
        .from("demand_forecasts")
        .select(
          "product_id, horizon_days, predicted_demand, recommended_reorder_qty, days_until_stockout, confidence_score",
        )
        .eq("business_id", businessId)
        .eq("horizon_days", 7),
    ]);

    const products = prodRes.data ?? [];
    const batches = batchRes.data ?? [];
    const saleItems = salesRes.data ?? [];
    const forecasts = forecastRes.data ?? [];

    const lowStock = products.filter((p) => p.stock_quantity <= p.min_stock_threshold);
    const expiredBatches = batches.filter((b) => b.risk_tier === "expired");
    const nearExpiryBatches = batches.filter(
      (b) => b.risk_tier !== "expired" && b.days_remaining <= 7,
    );
    const valueAtRisk = batches.reduce((s, b) => s + Number(b.purchase_value_at_risk ?? 0), 0);
    const revenue30 = saleItems.reduce((s, i) => s + Number(i.line_total ?? 0), 0);
    const cogs30 = saleItems.reduce((s, i) => s + Number(i.line_cogs ?? 0), 0);

    const salesByProduct = new Map<string, { qty: number; rev: number }>();
    for (const item of saleItems) {
      const cur = salesByProduct.get(item.product_name) ?? { qty: 0, rev: 0 };
      cur.qty += item.quantity;
      cur.rev += Number(item.line_total ?? 0);
      salesByProduct.set(item.product_name, cur);
    }
    const topSellers = [...salesByProduct.entries()]
      .sort((a, b) => b[1].rev - a[1].rev)
      .slice(0, 5)
      .map(([name, stats]) => ({ name, ...stats }));

    const contextData = {
      business: bizRes.data,
      intent,
      totals: {
        totalProducts: products.length,
        totalStockValue: +products
          .reduce((s, p) => s + p.stock_quantity * Number(p.purchase_price), 0)
          .toFixed(2),
        lowStockCount: lowStock.length,
        expiredBatchCount: expiredBatches.length,
        nearExpiry7dCount: nearExpiryBatches.length,
        expiryValueAtRisk: +valueAtRisk.toFixed(2),
        revenueLast30Days: +revenue30.toFixed(2),
        grossProfitLast30Days: +(revenue30 - cogs30).toFixed(2),
      },
      lowStockItems: lowStock.slice(0, 8),
      expiredBatches: expiredBatches.slice(0, 6),
      nearExpiryBatches: nearExpiryBatches.slice(0, 8),
      topSellersLast30Days: topSellers,
      forecasts7d: forecasts.slice(0, 8),
    };

    const systemPrompt = [
      "You are GROZI AI Business Copilot for an independent local store.",
      "CRITICAL GROUNDING & FORMATTING RULES:",
      "1. Use ONLY the verified database metrics provided in the JSON context below. Never invent numbers, SKUs, sales figures, or product names.",
      "2. Never recommend selling or discounting expired batches (days_remaining < 0). For expired batches, advise removal and write-off.",
      "3. Distinguish clearly between actual historical figures and estimated forecasts.",
      "4. NEVER use markdown formatting like **, *, __, #, tables, or backticks. Format cleanly with plain section titles ending in ':' and '•' bullets.",
    ].join("\n");

    const rawAnswer = await callGroqChat([
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `VERIFIED_STORE_DATA:\n${JSON.stringify(contextData)}\n\nMERCHANT_QUESTION:\n${query}`,
      },
    ]);
    const answer = rawAnswer
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/__([^_]+)__/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/^#{1,6}\s*(.+)$/gm, "$1:")
      .replace(/^\s*[-*+]\s+/gm, "• ")
      .replace(/\*{2,}/g, "")
      .trim();

    const activeSessionId = sessionId || crypto.randomUUID();
    await supabase.from("ai_chat_history").insert([
      {
        business_id: businessId,
        user_id: userId,
        session_id: activeSessionId,
        role: "user",
        content: query,
        intent,
      },
      {
        business_id: businessId,
        user_id: userId,
        session_id: activeSessionId,
        role: "assistant",
        content: answer,
        intent,
        context_summary_json: contextData.totals,
      },
    ]);

    return jsonResponse({
      answer,
      intent,
      sessionId: activeSessionId,
      metrics: contextData.totals,
    });
  } catch (error) {
    console.error("ai-copilot error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Failed to answer query" },
      500,
    );
  }
});
