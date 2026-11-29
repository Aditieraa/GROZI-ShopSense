import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-scheduled-alert-secret",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Simple per-isolate rate limiter for expensive AI calls
const rateBucket = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateBucket.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBucket.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

export async function requireBusinessMember(
  req: Request,
  businessId: string,
): Promise<{ supabase: SupabaseClient; userId: string } | Response> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return jsonResponse({ error: "Missing Authorization header" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    return jsonResponse({ error: "Invalid or expired session" }, 401);
  }

  const { data: membership, error: memberErr } = await supabase
    .from("business_members")
    .select("role")
    .eq("business_id", businessId)
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (memberErr || !membership) {
    return jsonResponse({ error: "Forbidden: you are not a member of this business" }, 403);
  }

  return { supabase, userId: userData.user.id };
}

export async function callGroqChat(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  options: { temperature?: number; jsonMode?: boolean; maxTokens?: number } = {},
): Promise<string> {
  const apiKey = Deno.env.get("GROQ_API_KEY");
  const preferred = Deno.env.get("GROQ_MODEL") ?? "qwen/qwen3.8-27b";
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured in Edge Function secrets.");
  }

  const candidates = [
    ...new Set([preferred, "qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"]),
  ];
  let lastError = "Groq API failed";

  for (const model of candidates) {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options.temperature ?? 0.25,
        max_tokens: options.maxTokens ?? 900,
        ...(options.jsonMode && model.startsWith("qwen/")
          ? { response_format: { type: "json_object" } }
          : {}),
      }),
    });

    if (response.ok) {
      const payload = await response.json();
      const raw = String(payload?.choices?.[0]?.message?.content ?? "").trim();
      return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    }
    const errText = await response.text();
    lastError = `Groq API (${model}) returned ${response.status}: ${errText.slice(0, 200)}`;
    if (response.status !== 404 && response.status !== 400) break;
  }

  throw new Error(lastError);
}
