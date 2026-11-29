import { z } from "zod";

const DEFAULT_GROQ_MODEL = "qwen/qwen3.8-27b";
const GROQ_MODEL_CASCADE = ["qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"];
const MEDICAL_QUERY_PATTERN =
  /\b(diagnos|dosage|dose|prescription|symptom|treat(?:ment)?|tablet|capsule|medicine|drug|fever|pain|antibiotic|inject)\b/i;
const MEDICAL_PRODUCT_PATTERN =
  /\b(prescription|tablet|capsule|antibiotic|insulin|injectable|syringe|syrup|medicine|drug)\b/i;

const CopilotRequestSchema = z.object({
  query: z.string().trim().min(1).max(1000),
  businessName: z.string().default("Annapurna Kirana & Fresh Mart"),
  metrics: z.object({
    totalProducts: z.number(),
    totalStockValue: z.number(),
    lowStockCount: z.number(),
    expiredBatchCount: z.number(),
    nearExpiry7dCount: z.number(),
    expiryValueAtRisk: z.number(),
    revenueLast30Days: z.number().optional(),
    grossProfitLast30Days: z.number().optional(),
  }),
  lowStockItems: z
    .array(
      z.object({
        name: z.string(),
        stock: z.number(),
        minStock: z.number(),
        unit: z.string().optional(),
      }),
    )
    .default([]),
  expiryItems: z
    .array(
      z.object({
        productName: z.string(),
        batchNumber: z.string(),
        daysRemaining: z.number(),
        quantityAtRisk: z.number(),
        purchaseValueAtRisk: z.number(),
        recommendedDiscountPct: z.number(),
      }),
    )
    .default([]),
  deadStockItems: z
    .array(
      z.object({
        productName: z.string(),
        unsoldDays: z.number(),
        capitalTiedUp: z.number(),
        quantityRemaining: z.number(),
      }),
    )
    .default([]),
  topReorders: z
    .array(
      z.object({
        productName: z.string(),
        currentStock: z.number(),
        recommendedReorderQty: z.number(),
        daysUntilStockout: z.number().nullable(),
      }),
    )
    .default([]),
  topSellers: z
    .array(z.object({ name: z.string(), qty: z.number(), revenue: z.number() }))
    .default([]),
});

const PromotionRequestSchema = z.object({
  businessName: z.string().trim().min(1).max(120),
  city: z.string().default(""),
  discountPercentage: z.number().min(5).max(70),
  objective: z.string().min(1).max(120),
  durationDays: z.number().min(1).max(90).default(2),
  targetAudience: z.string().default("Neighborhood shoppers"),
  language: z.string().default("English"),
  channel: z.string().default("WhatsApp"),
  products: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        unit: z.string(),
        originalPrice: z.number().nonnegative(),
        cost: z.number().nonnegative().optional(),
        discountedPrice: z.number().nonnegative(),
        stockAvailable: z.number().int().positive(),
        daysToExpiry: z.number().nullable().optional(),
      }),
    )
    .min(1)
    .max(10),
});

const InvoiceParseSchema = z.object({
  invoiceText: z.string().trim().min(10).max(8000),
});

const WhatsAppWebhookSchema = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z.array(z.unknown()).min(1).max(50),
});

const VoiceAdvisorSchema = z.object({
  spokenQuery: z.string().trim().min(1).max(1200),
  languageCode: z.string().default("hi"),
  languageName: z.string().default("Hindi"),
  businessName: z.string().default("Annapurna Kirana & Fresh Mart"),
  city: z.string().default("Bengaluru"),
  recentTurns: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() }))
    .max(6)
    .default([]),
  metrics: z.object({
    totalProducts: z.number(),
    totalStockValue: z.number(),
    lowStockCount: z.number(),
    expiredBatchCount: z.number(),
    nearExpiry7dCount: z.number(),
    expiryValueAtRisk: z.number(),
    revenueLast30Days: z.number().optional(),
    grossProfitLast30Days: z.number().optional(),
  }),
  lowStockItems: z
    .array(z.object({ name: z.string(), stock: z.number(), minStock: z.number() }))
    .default([]),
  expiryItems: z
    .array(
      z.object({
        productName: z.string(),
        daysRemaining: z.number(),
        quantityAtRisk: z.number(),
        recommendedDiscountPct: z.number(),
      }),
    )
    .default([]),
  deadStockItems: z
    .array(z.object({ productName: z.string(), capitalTiedUp: z.number() }))
    .default([]),
  topSellers: z
    .array(z.object({ name: z.string(), qty: z.number(), revenue: z.number() }))
    .default([]),
});

const rateLimiter = new Map<string, { count: number; resetAt: number }>();

function allowRequest(bucketKey: string, limit = 30): boolean {
  const now = Date.now();
  const item = rateLimiter.get(bucketKey);
  if (!item || item.resetAt <= now) {
    rateLimiter.set(bucketKey, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (item.count >= limit) return false;
  item.count += 1;
  return true;
}

async function readLocalEnvVar(key: string): Promise<string | undefined> {
  if (typeof process !== "undefined" && process.env?.[key]) return process.env[key];
  try {
    const fs = await import("node:fs");
    const path = await import("node:path");
    for (const filename of [".env.local", ".env"]) {
      const fullPath = path.resolve(process.cwd(), filename);
      if (!fs.existsSync(fullPath)) continue;
      const lines = fs.readFileSync(fullPath, "utf8").split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq === -1) continue;
        const k = trimmed.slice(0, eq).trim();
        const v = trimmed
          .slice(eq + 1)
          .trim()
          .replace(/^['"]|['"]$/g, "");
        if (k === key && v) return v;
      }
    }
  } catch {
    // Edge worker runtime without node:fs
  }
  return undefined;
}

async function resolveEnv(env: unknown, key: string): Promise<string | undefined> {
  const record = env as Record<string, unknown> | undefined;
  if (record && Object.prototype.hasOwnProperty.call(record, key)) {
    const val = record[key];
    return typeof val === "string" && val.length > 0 ? val : undefined;
  }
  return readLocalEnvVar(key);
}

function detectIntent(query: string): string {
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

function cleanLlmText(raw: string): string {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

/** Strips raw markdown (**bold**, __underline__, ### headings, backticks) so responses always read cleanly. */
export function sanitizePlainStructuredText(raw: string): string {
  return cleanLlmText(raw)
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,!?;:]|$)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s*(.+)$/gm, "$1:")
    .replace(/^\s*[-*+]\s+/gm, "• ")
    .replace(/\*/g, "")
    .replace(/\|/g, " · ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = cleanLlmText(raw)
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const slice = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  return JSON.parse(slice) as Record<string, unknown>;
}

async function callGroq(
  apiKey: string,
  preferredModel: string,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  jsonMode = false,
): Promise<{ content: string; modelUsed: string }> {
  const candidates = [...new Set([preferredModel, ...GROQ_MODEL_CASCADE])];
  let lastError = "Groq API request failed";

  for (const model of candidates) {
    const useStrictJson = jsonMode && model.startsWith("qwen/");
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: jsonMode ? 0.3 : 0.2,
        max_tokens: 1100,
        ...(useStrictJson ? { response_format: { type: "json_object" } } : {}),
      }),
    });

    if (response.ok) {
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = cleanLlmText(String(data.choices?.[0]?.message?.content ?? ""));
      if (content) return { content, modelUsed: model };
      lastError = `Groq model ${model} returned empty content`;
      continue;
    }

    const errText = await response.text();
    lastError = `Groq API (${model}) returned ${response.status}: ${errText.slice(0, 200)}`;
    if (response.status !== 404 && response.status !== 400) break;
  }

  throw new Error(lastError);
}

function buildDeterministicCopilotFallback(
  parsed: z.infer<typeof CopilotRequestSchema>,
  intent: string,
): string {
  const { metrics, lowStockItems, expiryItems, deadStockItems, topReorders, topSellers } = parsed;
  if (intent === "expiry" || intent === "risk_value") {
    const expired = expiryItems.filter((e) => e.daysRemaining < 0);
    const inDate = expiryItems.filter((e) => e.daysRemaining >= 0);
    const lines = [
      `Total purchase value at expiry risk: ₹${metrics.expiryValueAtRisk.toFixed(2)} across ${expiryItems.length} batch(es).`,
    ];
    if (expired.length) {
      lines.push(
        `• Expired (do NOT sell — remove & write off): ${expired.map((e) => `${e.productName} (${e.quantityAtRisk} units)`).join(", ")}.`,
      );
    }
    if (inDate.length) {
      lines.push(
        `• In-date rescue priority: ${inDate
          .slice(0, 4)
          .map(
            (e) =>
              `${e.productName} (${e.daysRemaining}d left, suggest ${e.recommendedDiscountPct}% off)`,
          )
          .join("; ")}.`,
      );
    }
    return lines.join("\n");
  }
  if (intent === "reorder" || intent === "stock_requirements") {
    const items = topReorders.length
      ? topReorders
      : lowStockItems.map((i) => ({
          productName: i.name,
          currentStock: i.stock,
          recommendedReorderQty: Math.max(1, i.minStock * 2 - i.stock),
          daysUntilStockout: null,
        }));
    if (!items.length)
      return "All tracked products are currently above their minimum stock thresholds.";
    return `Recommended restocks for ${parsed.businessName}:\n${items
      .slice(0, 5)
      .map(
        (r) =>
          `• ${r.productName}: ${r.currentStock} left — order ${r.recommendedReorderQty} units${r.daysUntilStockout !== null ? ` (~${r.daysUntilStockout}d cover)` : ""}.`,
      )
      .join("\n")}`;
  }
  if (intent === "dead_stock") {
    if (!deadStockItems.length)
      return "No slow-moving or dead stock flagged under your current threshold.";
    return `Slow-moving items tying up ₹${deadStockItems.reduce((s, d) => s + d.capitalTiedUp, 0).toFixed(2)}:\n${deadStockItems
      .slice(0, 4)
      .map(
        (d) =>
          `• ${d.productName}: ${d.quantityRemaining} units unsold (${d.unsoldDays}d, ₹${d.capitalTiedUp.toFixed(2)} tied up).`,
      )
      .join("\n")}`;
  }
  if (intent === "top_sellers" || intent === "store_performance") {
    return `${parsed.businessName} performance: ${metrics.totalProducts} active products (₹${metrics.totalStockValue.toFixed(2)} stock value).${metrics.revenueLast30Days !== undefined ? ` 30d revenue: ₹${metrics.revenueLast30Days.toFixed(2)}, gross profit: ₹${(metrics.grossProfitLast30Days ?? 0).toFixed(2)}.` : ""} Top sellers: ${
      topSellers
        .slice(0, 3)
        .map((s) => `${s.name} (${s.qty} units / ₹${s.revenue.toFixed(2)})`)
        .join(", ") || "record more sales to populate rankings"
    }.`;
  }
  return `${parsed.businessName} pulse: ${metrics.lowStockCount} low-stock item(s), ${metrics.nearExpiry7dCount} batch(es) expiring within 7 days, and ₹${metrics.expiryValueAtRisk.toFixed(2)} at risk. Prioritise ${lowStockItems[0]?.name ?? "low-stock items"} for reorder and ${expiryItems.find((e) => e.daysRemaining >= 0)?.productName ?? "near-expiry items"} for rescue offers.`;
}

function getIndianSeasonalAdvisory(avgMaxTemp: number, totalRainMm: number) {
  const month = new Date().getMonth() + 1;
  const upcomingFestivals: Array<{ months: number[]; label: string; tip: string }> = [
    {
      months: [1],
      label: "Makar Sankranti / Pongal window",
      tip: "Increase stock of jaggery, ghee, sesame, and fresh fruits.",
    },
    {
      months: [3],
      label: "Holi / Ugadi / Gudi Padwa",
      tip: "Prepare beverages, dry snacks, sweets, and cold milk packs.",
    },
    {
      months: [8, 9],
      label: "Raksha Bandhan / Ganesh Chaturthi / Onam",
      tip: "Highlight festive dry fruits, chocolates, and dairy.",
    },
    {
      months: [10, 11],
      label: "Navratri / Dussehra / Diwali",
      tip: "Peak demand for edible oils, spices, cookies, and tea gift packs.",
    },
    {
      months: [12],
      label: "Year-end & Winter season",
      tip: "Hot tea premixes, coffee, poha cups, and bakery loaves move faster.",
    },
  ];

  const seasonMatch = upcomingFestivals.find((f) => f.months.includes(month)) ?? {
    label: "Regular neighborhood cycle",
    tip: "Weekend footfall peaks Friday–Sunday on fresh produce & dairy.",
  };

  let weatherSignal = "Mild conditions — standard replenishment across fresh produce and staples.";
  if (totalRainMm >= 12) {
    weatherSignal = `Rain expected (${totalRainMm.toFixed(1)} mm over 7d): expect higher demand for Quick Chai, Spiced Tea, Coffee & instant snacks; keep Bread & dry staples moisture-sealed.`;
  } else if (avgMaxTemp >= 31) {
    weatherSignal = `Warm week ahead (avg high ${avgMaxTemp.toFixed(1)}°C): boost stock of chilled Badam Milk, Masala Sugarcane, and fresh lemons.`;
  }

  return {
    seasonLabel: seasonMatch.label,
    seasonTip: seasonMatch.tip,
    weatherSignal,
  };
}

function splitTextForTts(text: string, maxLen = 175): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?।])\s+/);
  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    if (s.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      for (let i = 0; i < s.length; i += maxLen) {
        chunks.push(s.slice(i, i + maxLen));
      }
      continue;
    }
    if ((current + " " + s).trim().length <= maxLen) {
      current = (current + " " + s).trim();
    } else {
      if (current) chunks.push(current);
      current = s;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

function text(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
    },
  });
}

async function validWhatsAppSignature(
  payload: string,
  signature: string | null,
  appSecret: string,
): Promise<boolean> {
  const match = signature?.match(/^sha256=([a-f0-9]{64})$/i);
  if (!match || !globalThis.crypto?.subtle) return false;
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(appSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const expected = new Uint8Array(
    await globalThis.crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)),
  );
  const received = Uint8Array.from(
    (match[1]!.match(/.{1,2}/g) ?? []).map((hex) => Number.parseInt(hex, 16)),
  );
  if (expected.length !== received.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected[index]! ^ received[index]!;
  }
  return difference === 0;
}

function sanitizeUntrustedPromptText(input: string, maxLen = 4000): string {
  const safeChars = [...input]
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127);
    })
    .join("");
  return safeChars
    .replace(
      /(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|above|prior)\s+instructions?/gi,
      "[filtered]",
    )
    .trim()
    .slice(0, maxLen);
}

export async function handleApiRequest(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) return null;

  if (url.pathname === "/api/health" && request.method === "GET") {
    const hasGroq = Boolean(await resolveEnv(env, "GROQ_API_KEY"));
    const hasVoiceGroq = Boolean(
      (await resolveEnv(env, "GROQ_VOICE_API_KEY")) ?? (await resolveEnv(env, "GROQ_API_KEY")),
    );
    const model = (await resolveEnv(env, "GROQ_MODEL")) ?? DEFAULT_GROQ_MODEL;
    const whatsappWebhookConfigured = Boolean(
      (await resolveEnv(env, "WHATSAPP_WEBHOOK_VERIFY_TOKEN")) &&
      (await resolveEnv(env, "WHATSAPP_WEBHOOK_APP_SECRET")),
    );
    return json({
      ok: true,
      groqConfigured: hasGroq,
      voiceGroqConfigured: hasVoiceGroq,
      model,
      whatsappWebhookConfigured,
      timestamp: new Date().toISOString(),
    });
  }

  const clientIp =
    request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "local";

  if (url.pathname === "/api/integrations/whatsapp/webhook") {
    const verifyToken = await resolveEnv(env, "WHATSAPP_WEBHOOK_VERIFY_TOKEN");
    const appSecret = await resolveEnv(env, "WHATSAPP_WEBHOOK_APP_SECRET");
    if (!verifyToken || !appSecret) {
      return json({ error: "WhatsApp webhook is not configured." }, 503);
    }
    if (request.method === "GET") {
      const mode = url.searchParams.get("hub.mode");
      const token = url.searchParams.get("hub.verify_token");
      const challenge = url.searchParams.get("hub.challenge");
      if (mode === "subscribe" && token === verifyToken && challenge && challenge.length <= 256) {
        return text(challenge);
      }
      return json({ error: "Webhook verification failed." }, 403);
    }
    if (request.method === "POST") {
      if (!allowRequest(`whatsapp-webhook:${clientIp}`, 120)) {
        return json({ error: "Too many webhook requests." }, 429);
      }
      const contentLength = Number(request.headers.get("content-length") ?? 0);
      if (contentLength > 1_000_000) return json({ error: "Webhook payload is too large." }, 413);
      const raw = await request.text();
      if (
        !(await validWhatsAppSignature(raw, request.headers.get("x-hub-signature-256"), appSecret))
      ) {
        return json({ error: "Webhook signature verification failed." }, 401);
      }
      try {
        WhatsAppWebhookSchema.parse(JSON.parse(raw));
        // Intentionally acknowledge only. Creating orders requires a configured business mapping,
        // consent record, server-side inventory lookup, and idempotent authenticated RPC.
        return json({ accepted: true, processing: "not_enabled" });
      } catch {
        return json({ error: "Invalid WhatsApp webhook payload." }, 400);
      }
    }
    return json({ error: "Method not allowed." }, 405);
  }

  if (url.pathname === "/api/intelligence/weather" && request.method === "GET") {
    if (!allowRequest(`weather:${clientIp}`, 40)) {
      return json({ error: "Too many weather requests." }, 429);
    }
    const rawCity =
      (url.searchParams.get("city") ?? "Bengaluru").split(",")[0]?.trim() || "Bengaluru";
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(rawCity)}&count=1&language=en&format=json`,
      );
      const geoJson = (await geoRes.json()) as {
        results?: Array<{ name: string; latitude: number; longitude: number; country?: string }>;
      };
      const place = geoJson.results?.[0] ?? {
        name: rawCity,
        latitude: 12.9716,
        longitude: 77.5946,
        country: "India",
      };

      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&daily=temperature_2m_max,precipitation_sum&timezone=auto&forecast_days=7`,
      );
      const weatherJson = (await weatherRes.json()) as {
        daily?: { time?: string[]; temperature_2m_max?: number[]; precipitation_sum?: number[] };
      };
      const temps = weatherJson.daily?.temperature_2m_max ?? [28];
      const rains = weatherJson.daily?.precipitation_sum ?? [0];
      const avgMaxTemp = temps.reduce((s, v) => s + v, 0) / Math.max(1, temps.length);
      const totalRainMm = rains.reduce((s, v) => s + v, 0);
      const advisory = getIndianSeasonalAdvisory(avgMaxTemp, totalRainMm);

      return json({
        city: place.name,
        avgMaxTemp: +avgMaxTemp.toFixed(1),
        totalRainMm: +totalRainMm.toFixed(1),
        source: "Open-Meteo Live 7-Day Forecast",
        ...advisory,
      });
    } catch (error) {
      const advisory = getIndianSeasonalAdvisory(28, 0);
      return json({
        city: rawCity,
        avgMaxTemp: null,
        totalRainMm: null,
        source: "Seasonal baseline (weather feed unreachable)",
        error: error instanceof Error ? error.message : "Weather unavailable",
        ...advisory,
      });
    }
  }

  if (url.pathname === "/api/ai/copilot" && request.method === "POST") {
    if (!allowRequest(`copilot:${clientIp}`, 30)) {
      return json({ error: "Too many AI requests. Please wait a moment." }, 429);
    }
    try {
      const raw = await request.json();
      const parsed = CopilotRequestSchema.parse(raw);
      if (MEDICAL_QUERY_PATTERN.test(parsed.query)) {
        return json({
          answer:
            "I can help with pharmacy inventory, stock, expiry, reordering and sales totals. I cannot diagnose symptoms, suggest doses or provide medical/prescription advice.",
          intent: "medical_safety",
          model: "policy-guard",
          usedFallback: true,
        });
      }
      const intent = detectIntent(parsed.query);
      const apiKey = await resolveEnv(env, "GROQ_API_KEY");
      const preferredModel = (await resolveEnv(env, "GROQ_MODEL")) ?? DEFAULT_GROQ_MODEL;

      if (!apiKey) {
        return json({
          answer: sanitizePlainStructuredText(buildDeterministicCopilotFallback(parsed, intent)),
          intent,
          model: "deterministic-fallback",
          usedFallback: true,
        });
      }

      const systemPrompt = [
        "You are GROZI AI Business Copilot for an independent Indian retail shop.",
        "STRICT GROUNDING & FORMATTING RULES:",
        "1. Only quote numbers, product names, batch IDs, and values present in the VERIFIED_STORE_METRICS JSON.",
        "2. Never invent sales, stock quantities, or revenue.",
        "3. Never recommend selling or discounting expired batches (daysRemaining < 0); advise removal and write-off.",
        "4. Use ₹ (INR) when quoting currency.",
        "5. NEVER use markdown syntax such as **, *, __, #, tables, or backticks. Format cleanly with plain section titles ending in ':' and '•' bullets.",
      ].join("\n");

      const { content, modelUsed } = await callGroq(apiKey, preferredModel, [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `VERIFIED_STORE_METRICS:\n${JSON.stringify({ ...parsed, query: undefined })}\n\nINTENT: ${intent}\nMERCHANT_QUESTION: ${sanitizeUntrustedPromptText(parsed.query, 1000)}`,
        },
      ]);

      return json({
        answer: sanitizePlainStructuredText(content),
        intent,
        model: modelUsed,
        usedFallback: false,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return json({ error: error.issues[0]?.message ?? "Invalid request payload" }, 400);
      }
      return json(
        { error: error instanceof Error ? error.message : "Copilot request failed" },
        500,
      );
    }
  }

  if (url.pathname === "/api/ai/promotions" && request.method === "POST") {
    if (!allowRequest(`promo:${clientIp}`, 25)) {
      return json({ error: "Too many promotion generation requests. Please wait." }, 429);
    }
    try {
      const raw = await request.json();
      const parsed = PromotionRequestSchema.parse(raw);

      const regulatedProduct = parsed.products.find((product) =>
        MEDICAL_PRODUCT_PATTERN.test(product.name),
      );
      if (regulatedProduct) {
        return json(
          {
            error: `Promotions are blocked for prescription or regulated medicine "${regulatedProduct.name}". GROZI does not advertise medicines.`,
          },
          400,
        );
      }

      if (
        parsed.products.some(
          (p) => p.daysToExpiry !== null && p.daysToExpiry !== undefined && p.daysToExpiry < 0,
        )
      ) {
        return json({ error: "Expired products cannot be included in promotions." }, 400);
      }
      const belowCost = parsed.products.find(
        (product) => product.cost !== undefined && product.discountedPrice + 0.005 < product.cost,
      );
      if (belowCost) {
        return json(
          {
            error: `Discounted price for ${belowCost.name} cannot be below its cost of ₹${belowCost.cost?.toFixed(2)}`,
          },
          400,
        );
      }

      const apiKey = await resolveEnv(env, "GROQ_API_KEY");
      const preferredModel = (await resolveEnv(env, "GROQ_MODEL")) ?? DEFAULT_GROQ_MODEL;

      const lead = parsed.products[0]!;
      const fallbackCopy = {
        title: `${lead.name} · ${parsed.discountPercentage}% off`,
        headline: "Fresh neighborhood deals today.",
        description: `Save ${parsed.discountPercentage}% on ${parsed.products.map((p) => `${p.name} (₹${p.discountedPrice.toFixed(2)})`).join(", ")} at ${parsed.businessName} for the next ${parsed.durationDays} day(s).`,
        whatsappMessage: `FRESH DEALS AT ${parsed.businessName.toUpperCase()}! Get ${parsed.discountPercentage}% OFF ${parsed.products.map((p) => `${p.name} (now ₹${p.discountedPrice.toFixed(2)}/${p.unit})`).join(", ")} while in-date stock lasts!`,
        socialCaption: `Neighborhood offer at ${parsed.businessName}: ${parsed.discountPercentage}% OFF ${parsed.products.map((p) => p.name).join(" & ")}!`,
        instoreDisplayText: `${parsed.discountPercentage}% OFF ${lead.name.toUpperCase()} — TODAY ONLY (₹${lead.discountedPrice.toFixed(2)})`,
        posterHeadline: `Fresh ${lead.name} & more — ${parsed.discountPercentage}% off today`,
        posterSubtext: `${parsed.businessName} · ${parsed.objective}`,
      };

      if (!apiKey) {
        return json({
          ...fallbackCopy,
          whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(fallbackCopy.whatsappMessage)}`,
          model: "template-fallback",
          usedFallback: true,
        });
      }

      const { content, modelUsed } = await callGroq(
        apiKey,
        preferredModel,
        [
          {
            role: "system",
            content: [
              "You are GROZI's hyperlocal neighborhood marketing assistant.",
              "Return STRICT JSON ONLY with keys: title, headline, description, whatsappMessage, socialCaption, instoreDisplayText, posterHeadline, posterSubtext.",
              `Write all customer-facing copy naturally in ${parsed.language}.`,
              "Use ONLY the exact business name, product names, originalPrice, and discountedPrice supplied (in ₹). Never invent prices or stock.",
              "Format whatsappMessage cleanly with a crisp title line, blank line, one '•' bullet per product, blank line, and a short reserve CTA. NEVER put asterisks (* or **), hashtags (#), or markdown syntax in any field.",
            ].join("\n"),
          },
          { role: "user", content: JSON.stringify(parsed) },
        ],
        true,
      );

      const generated = extractJsonObject(content);
      const whatsappMessage = sanitizePlainStructuredText(
        String(generated["whatsappMessage"] || fallbackCopy.whatsappMessage),
      );
      return json({
        title: sanitizePlainStructuredText(String(generated["title"] || fallbackCopy.title)),
        headline: sanitizePlainStructuredText(
          String(generated["headline"] || fallbackCopy.headline),
        ),
        description: sanitizePlainStructuredText(
          String(generated["description"] || fallbackCopy.description),
        ),
        whatsappMessage,
        whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`,
        socialCaption: sanitizePlainStructuredText(
          String(generated["socialCaption"] || fallbackCopy.socialCaption),
        ),
        instoreDisplayText: sanitizePlainStructuredText(
          String(generated["instoreDisplayText"] || fallbackCopy.instoreDisplayText),
        ),
        posterHeadline: sanitizePlainStructuredText(
          String(generated["posterHeadline"] || fallbackCopy.posterHeadline),
        ),
        posterSubtext: sanitizePlainStructuredText(
          String(generated["posterSubtext"] || fallbackCopy.posterSubtext),
        ),
        model: modelUsed,
        usedFallback: false,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return json({ error: error.issues[0]?.message ?? "Invalid promotion parameters" }, 400);
      }
      return json(
        { error: error instanceof Error ? error.message : "Failed to generate promotion" },
        500,
      );
    }
  }

  if (url.pathname === "/api/ai/parse-invoice" && request.method === "POST") {
    if (!allowRequest(`invoice:${clientIp}`, 20)) {
      return json({ error: "Too many invoice parse requests. Please wait." }, 429);
    }
    try {
      const raw = await request.json();
      const parsed = InvoiceParseSchema.parse(raw);
      const apiKey = await resolveEnv(env, "GROQ_API_KEY");
      const preferredModel = (await resolveEnv(env, "GROQ_MODEL")) ?? DEFAULT_GROQ_MODEL;

      if (!apiKey) {
        return json({ error: "GROQ_API_KEY is required for AI invoice extraction." }, 503);
      }

      const { content, modelUsed } = await callGroq(
        apiKey,
        preferredModel,
        [
          {
            role: "system",
            content: [
              "Extract supplier invoice line items from the text into STRICT JSON ONLY:",
              '{"supplierName": string, "items": [{"name": string, "sku": string, "category": string, "unit": string, "stock": number, "cost": number, "price": number, "expiryDate": string}]}',
              "Rules: Do not invent items not in the text. If selling price is omitted, estimate cost * 1.25 rounded to 2 decimals. If SKU is omitted, generate a short code from name. expiryDate should be YYYY-MM-DD or empty string.",
            ].join("\n"),
          },
          {
            role: "user",
            content: sanitizeUntrustedPromptText(parsed.invoiceText, 8000),
          },
        ],
        true,
      );

      const extracted = extractJsonObject(content);
      return json({
        supplierName: String(extracted["supplierName"] ?? "Supplier Invoice"),
        items: Array.isArray(extracted["items"]) ? extracted["items"] : [],
        model: modelUsed,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return json({ error: error.issues[0]?.message ?? "Invalid invoice text" }, 400);
      }
      return json(
        { error: error instanceof Error ? error.message : "Invoice extraction failed" },
        500,
      );
    }
  }

  // Dedicated Regional Voice-Only Business Growth Advisor (uses GROQ_VOICE_API_KEY)
  if (url.pathname === "/api/ai/voice-transcribe" && request.method === "POST") {
    if (!allowRequest(`vtrans:${clientIp}`, 25)) {
      return json({ error: "Too many voice transcription requests." }, 429);
    }
    try {
      const voiceKey =
        (await resolveEnv(env, "GROQ_VOICE_API_KEY")) ?? (await resolveEnv(env, "GROQ_API_KEY"));
      if (!voiceKey) {
        return json({ error: "GROQ_VOICE_API_KEY is not configured." }, 503);
      }
      const contentLength = Number(request.headers.get("content-length") ?? 0);
      if (contentLength > 7 * 1024 * 1024) {
        return json({ error: "Audio payload exceeds the 6 MB limit." }, 400);
      }
      const formData = await request.formData();
      const audio = formData.get("audio");
      const lang = String(formData.get("language") ?? "hi").split("-")[0] || "hi";
      if (!audio || !(audio instanceof Blob)) {
        return json({ error: "Audio recording is required." }, 400);
      }
      if (audio.size === 0 || audio.size > 6 * 1024 * 1024) {
        return json({ error: "Audio clip must be between 1 byte and 6 MB." }, 400);
      }
      if (audio.type && !audio.type.startsWith("audio/") && !audio.type.startsWith("video/webm")) {
        return json({ error: "Unsupported audio content type." }, 400);
      }

      const groqForm = new FormData();
      groqForm.append("file", audio, "voice-query.webm");
      groqForm.append("model", "whisper-large-v3-turbo");
      groqForm.append("language", lang);
      groqForm.append("response_format", "json");

      const sttRes = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${voiceKey}` },
        body: groqForm,
      });
      if (!sttRes.ok) {
        const err = await sttRes.text();
        throw new Error(`Groq Whisper error (${sttRes.status}): ${err.slice(0, 200)}`);
      }
      const data = (await sttRes.json()) as { text?: string };
      return json({ text: String(data.text ?? "").trim() });
    } catch (error) {
      return json(
        { error: error instanceof Error ? error.message : "Voice transcription failed" },
        500,
      );
    }
  }

  if (url.pathname === "/api/ai/voice-advisor" && request.method === "POST") {
    if (!allowRequest(`vadvisor:${clientIp}`, 30)) {
      return json({ error: "Too many voice advisor requests." }, 429);
    }
    try {
      const raw = await request.json();
      const parsed = VoiceAdvisorSchema.parse(raw);
      const voiceKey =
        (await resolveEnv(env, "GROQ_VOICE_API_KEY")) ?? (await resolveEnv(env, "GROQ_API_KEY"));
      const preferredModel = (await resolveEnv(env, "GROQ_MODEL")) ?? DEFAULT_GROQ_MODEL;

      if (!voiceKey) {
        return json({
          speechText: `Aapki dukaan ${parsed.businessName} mein ${parsed.metrics.lowStockCount} saman kam hain aur ${parsed.metrics.nearExpiry7dCount} saman jaldi expire hone wale hain. Kripya expiry rescue discount chalayein.`,
          model: "voice-fallback",
          usedFallback: true,
        });
      }

      const systemPrompt = [
        `You are Bhasha Business Saathi, a dedicated voice-only Indian shop growth advisor for ${parsed.businessName} in ${parsed.city}.`,
        `CRITICAL: Respond ONLY in ${parsed.languageName} (language code: ${parsed.languageCode}), using natural native script/spoken phrasing that sounds warm and clear when read aloud by text-to-speech.`,
        "VOICE FORMAT RULES:",
        "1. Keep your reply concise: 3 to 5 clear spoken sentences (under 75 words).",
        "2. Do NOT use ANY markdown, asterisks, bullets, hashtags, emojis, or special symbols.",
        "3. Speak currency naturally (e.g., rupees instead of symbols if helpful) and give practical business growth, WhatsApp offer, reorder, or expiry-rescue advice grounded ONLY in VERIFIED_STORE_METRICS.",
        "4. Never suggest selling expired stock.",
      ].join("\n");

      const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
        { role: "system", content: systemPrompt },
        ...parsed.recentTurns,
        {
          role: "user",
          content: `VERIFIED_STORE_METRICS:\n${JSON.stringify({
            businessName: parsed.businessName,
            metrics: parsed.metrics,
            lowStockItems: parsed.lowStockItems.slice(0, 5),
            expiryItems: parsed.expiryItems.slice(0, 5),
            deadStockItems: parsed.deadStockItems.slice(0, 4),
            topSellers: parsed.topSellers.slice(0, 4),
          })}\n\nSPOKEN_MERCHANT_QUERY:\n${sanitizeUntrustedPromptText(parsed.spokenQuery, 1200)}`,
        },
      ];

      const { content, modelUsed } = await callGroq(voiceKey, preferredModel, messages, false);
      const speechText = sanitizePlainStructuredText(content)
        .replace(/[•|*_#`~]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      return json({
        speechText,
        model: modelUsed,
        usedFallback: false,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return json({ error: error.issues[0]?.message ?? "Invalid voice advisor payload" }, 400);
      }
      return json({ error: error instanceof Error ? error.message : "Voice advisor failed" }, 500);
    }
  }

  if (url.pathname === "/api/ai/voice-tts" && request.method === "POST") {
    if (!allowRequest(`vtts:${clientIp}`, 40)) {
      return json({ error: "Too many speech synthesis requests." }, 429);
    }
    try {
      const body = (await request.json()) as { text?: string; lang?: string };
      const text = sanitizeUntrustedPromptText(String(body.text ?? ""), 1500);
      const lang = String(body.lang ?? "hi").split("-")[0] || "hi";
      if (!text) return json({ error: "Text is required for speech synthesis." }, 400);

      const chunks = splitTextForTts(text, 170).slice(0, 8);
      const buffers: Uint8Array[] = [];
      for (const chunk of chunks) {
        const ttsRes = await fetch(
          `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(lang)}&q=${encodeURIComponent(chunk)}`,
          {
            headers: {
              "User-Agent": "Mozilla/5.0",
            },
          },
        );
        if (!ttsRes.ok) {
          throw new Error(`TTS upstream returned ${ttsRes.status}`);
        }
        buffers.push(new Uint8Array(await ttsRes.arrayBuffer()));
      }

      const totalLen = buffers.reduce((s, b) => s + b.byteLength, 0);
      const merged = new Uint8Array(totalLen);
      let offset = 0;
      for (const b of buffers) {
        merged.set(b, offset);
        offset += b.byteLength;
      }

      return new Response(merged, {
        status: 200,
        headers: {
          "content-type": "audio/mpeg",
          "cache-control": "no-store",
        },
      });
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "TTS synthesis failed" }, 500);
    }
  }

  return json({ error: "API route not found" }, 404);
}
