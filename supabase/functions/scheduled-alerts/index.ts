import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { corsHeaders, jsonResponse } from "../_shared/auth.ts";

function constantTimeEqual(left: string, right: string): boolean {
  let mismatch = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    mismatch |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return mismatch === 0;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const cronSecret = Deno.env.get("SCHEDULED_ALERTS_CRON_SECRET") ?? "";
    if (!cronSecret) {
      return jsonResponse({ error: "Scheduler secret is not configured" }, 503);
    }
    const suppliedSecret = req.headers.get("x-scheduled-alert-secret") ?? "";
    if (
      suppliedSecret.length !== cronSecret.length ||
      !constantTimeEqual(suppliedSecret, cronSecret)
    ) {
      return jsonResponse({ error: "Forbidden scheduler request" }, 403);
    }
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!serviceKey) return jsonResponse({ error: "Service role key missing" }, 500);

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: businesses } = await admin.from("businesses").select("id");
    let inserted = 0;

    for (const biz of businesses ?? []) {
      const [{ data: products }, { data: batches }] = await Promise.all([
        admin
          .from("products")
          .select("id, name, stock_quantity, min_stock_threshold")
          .eq("business_id", biz.id)
          .eq("is_active", true),
        admin
          .from("v_batch_expiry_risk")
          .select("batch_id, product_name, days_remaining, risk_tier")
          .eq("business_id", biz.id),
      ]);

      const candidates: Array<Record<string, unknown>> = [];

      for (const p of products ?? []) {
        if (p.stock_quantity === 0) {
          candidates.push({
            business_id: biz.id,
            notification_type: "out_of_stock",
            title: `${p.name} is out of stock`,
            message: `Reorder ${p.name} immediately to avoid lost sales.`,
            action_route: "/workspace/forecast",
            severity: "critical",
            dedupe_key: `oos-${p.id}`,
          });
        } else if (p.stock_quantity <= p.min_stock_threshold) {
          candidates.push({
            business_id: biz.id,
            notification_type: "low_stock",
            title: `Low stock: ${p.name}`,
            message: `${p.stock_quantity} remaining (min threshold ${p.min_stock_threshold}).`,
            action_route: "/workspace/inventory",
            severity: "warning",
            dedupe_key: `low-${p.id}`,
          });
        }
      }

      for (const b of batches ?? []) {
        if (b.risk_tier === "expired") {
          candidates.push({
            business_id: biz.id,
            notification_type: "expired_batch",
            title: `Expired batch: ${b.product_name}`,
            message: `Remove expired batch from shelves and record write-off.`,
            action_route: "/workspace/expiry",
            severity: "critical",
            dedupe_key: `exp-${b.batch_id}`,
          });
        } else if (b.days_remaining <= 3) {
          candidates.push({
            business_id: biz.id,
            notification_type: "upcoming_expiry",
            title: `Expiring in ${b.days_remaining}d: ${b.product_name}`,
            message: `Launch a rescue discount before shelf life ends.`,
            action_route: "/workspace/expiry",
            severity: "warning",
            dedupe_key: `soon-${b.batch_id}`,
          });
        }
      }

      for (const note of candidates) {
        const { error } = await admin.from("notifications").insert(note);
        if (!error) inserted += 1;
      }
    }

    return jsonResponse({ ok: true, notificationsInserted: inserted });
  } catch (error) {
    console.error("scheduled-alerts error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Alert job failed" },
      500,
    );
  }
});
