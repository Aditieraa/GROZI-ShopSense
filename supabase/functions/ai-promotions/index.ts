import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import {
  callGroqChat,
  checkRateLimit,
  corsHeaders,
  jsonResponse,
  requireBusinessMember,
} from "../_shared/auth.ts";

function sanitizePlainText(raw: unknown): string {
  return String(raw ?? "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s*(.+)$/gm, "$1:")
    .replace(/^\s*[-*+]\s+/gm, "• ")
    .replace(/\*/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const body = await req.json();
    const {
      businessId,
      productIds,
      discountPercentage,
      objective = "Move near-expiry stock",
      durationDays = 2,
      targetAudience = "Neighborhood shoppers",
      language = "English",
      channel = "WhatsApp",
    } = body;

    if (!businessId || !Array.isArray(productIds) || productIds.length === 0) {
      return jsonResponse({ error: "businessId and at least one productId are required." }, 400);
    }

    const discount = Math.min(70, Math.max(5, Number(discountPercentage ?? 15)));
    const auth = await requireBusinessMember(req, businessId);
    if (auth instanceof Response) return auth;
    const { supabase, userId } = auth;

    if (!checkRateLimit(`promo:${userId}`, 20, 60_000)) {
      return jsonResponse({ error: "Rate limit exceeded for campaign generation." }, 429);
    }

    const [{ data: business }, { data: products }, { data: batches }] = await Promise.all([
      supabase.from("businesses").select("name, city, address").eq("id", businessId).single(),
      supabase
        .from("products")
        .select("id, name, selling_price, stock_quantity, unit, category_name")
        .eq("business_id", businessId)
        .in("id", productIds),
      supabase
        .from("inventory_batches")
        .select("product_id, expiry_date, quantity")
        .eq("business_id", businessId)
        .in("product_id", productIds)
        .gt("quantity", 0),
    ]);

    if (!products || products.length === 0) {
      return jsonResponse({ error: "No matching products found in this business." }, 404);
    }

    // Safety check: block expired-only products
    const today = new Date().toISOString().slice(0, 10);
    const validProducts = products.filter((p) => {
      if (p.stock_quantity <= 0) return false;
      const pBatches = (batches ?? []).filter((b) => b.product_id === p.id);
      if (pBatches.length === 0) return true;
      return pBatches.some((b) => !b.expiry_date || b.expiry_date >= today);
    });

    if (validProducts.length === 0) {
      return jsonResponse(
        { error: "Selected items are out of stock or expired and cannot be promoted." },
        400,
      );
    }

    const groundedProducts = validProducts.map((p) => ({
      id: p.id,
      name: p.name,
      unit: p.unit,
      originalPrice: Number(p.selling_price),
      discountedPrice: +(Number(p.selling_price) * (1 - discount / 100)).toFixed(2),
      stockAvailable: p.stock_quantity,
    }));

    const rawJson = await callGroqChat(
      [
        {
          role: "system",
          content: [
            "You are a hyperlocal retail marketing copywriter for GROZI.",
            "Return STRICT JSON with keys: title, headline, description, whatsappMessage, socialCaption, instoreDisplayText, posterHeadline, posterSubtext.",
            `Write all customer-facing copy in ${language}.`,
            "Use ONLY the exact business name, product names, original prices, and discounted prices provided. Never invent prices or stock counts.",
            "Format whatsappMessage cleanly using line breaks and '•' bullets. NEVER include asterisks (* or **), hashtags (#), or markdown syntax in any JSON field.",
          ].join("\n"),
        },
        {
          role: "user",
          content: JSON.stringify({
            businessName: business?.name ?? "Neighborhood Store",
            city: business?.city ?? "",
            discountPercentage: discount,
            objective,
            durationDays,
            targetAudience,
            channel,
            products: groundedProducts,
          }),
        },
      ],
      { jsonMode: true, temperature: 0.45 },
    );

    const parsed = JSON.parse(rawJson);
    const whatsappMessage = sanitizePlainText(parsed.whatsappMessage ?? "");
    const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`;
    const estimatedRescueValue = +groundedProducts
      .reduce((sum, p) => sum + p.discountedPrice * Math.min(p.stockAvailable, 12), 0)
      .toFixed(2);

    const { data: campaign, error: saveErr } = await supabase
      .from("marketing_campaigns")
      .insert({
        business_id: businessId,
        title: sanitizePlainText(parsed.title || `${groundedProducts[0]!.name} · ${discount}% off`),
        headline: sanitizePlainText(parsed.headline || "Fresh neighborhood deals today"),
        description: sanitizePlainText(parsed.description ?? ""),
        objective,
        discount_percentage: discount,
        duration_days: Number(durationDays),
        target_audience: targetAudience,
        language,
        channel,
        whatsapp_message: whatsappMessage,
        whatsapp_share_url: whatsappShareUrl,
        social_caption: sanitizePlainText(parsed.socialCaption ?? ""),
        instore_display_text: sanitizePlainText(parsed.instoreDisplayText ?? ""),
        poster_headline: sanitizePlainText(parsed.posterHeadline ?? parsed.headline ?? ""),
        poster_subtext: sanitizePlainText(parsed.posterSubtext || `${discount}% OFF today`),
        status: "ready",
        projected_sell_through_pct: Math.min(88, 52 + discount),
        estimated_rescue_value: estimatedRescueValue,
        created_by: userId,
      })
      .select("*")
      .single();

    if (saveErr || !campaign) throw saveErr ?? new Error("Failed to save campaign.");

    await supabase.from("campaign_products").insert(
      groundedProducts.map((p) => ({
        business_id: businessId,
        campaign_id: campaign.id,
        product_id: p.id,
        original_price: p.originalPrice,
        discounted_price: p.discountedPrice,
        discount_percentage: discount,
        quantity_allocated: p.stockAvailable,
      })),
    );

    return jsonResponse({ campaign, products: groundedProducts });
  } catch (error) {
    console.error("ai-promotions error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Failed to generate promotion" },
      500,
    );
  }
});
