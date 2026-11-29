# GROZI Retail Intelligence — Lovable/Supabase handoff

The frontend and deterministic business logic are implemented in `src/lib/retail-intelligence.ts` and the `/workspace/retail-intelligence` route. Existing GROZI migrations already apply business-scoped RLS and transactional RPCs for the core 22 tables. This repository is configured by `AGENTS.md` not to edit `supabase/migrations/` or `drizzle/`. Apply this contract through Lovable **only if the optional new records below are persisted**; the currently shipped advisory recommendation, pulse demo, local ShelfGuard observation, and offline queue do not write new Supabase tables.

## Security boundary

- Do not expose raw sales, customer names, phone numbers, messages, or per-store demand volumes from a cross-merchant query.
- Store every merchant-owned row with `business_id uuid not null` and enable RLS immediately.
- Policies must use a membership function such as `public.is_business_member(business_id)`. Select/insert/update/delete are allowed only when it returns true for `auth.uid()`.
- Keep `service_role` and any provider credentials exclusively in server/edge functions. Never send them to the browser.
- Validate every receipt and order write in a server-side transaction/RPC; the browser’s comparison is a preview, not authority.

## Required tables

### `retail_recommendations`

Merchant-scoped, auditable accept/reject/review state.

- `id uuid primary key`, `business_id uuid`, `kind text`, `payload jsonb`, `priority text`, `confidence numeric null`, `estimated_impact numeric null`, `action text null`, `acted_by uuid null`, `created_at timestamptz`, `updated_at timestamptz`.
- RLS: business members only. Restrict `action` to `accept`, `reject`, or `review` with a check constraint.

### `receiving_records` and `receiving_record_items`

Append-only receipt approval record, linked to a purchase order. Include `approved_by`, a source-document hash, and an idempotency key unique per business.

- Use an RPC `approve_receipt(p_business_id, p_purchase_order_id, p_lines, p_source_hash, p_idempotency_key)`.
- In one transaction: verify membership, lock the PO, verify no approved record has the same idempotency key/hash, reject unresolved discrepancy state, create batches/movements, update the PO, and write the audit record.

### `offline_operations`

Optional server acknowledgement ledger for offline queue replay.

- `business_id`, `operation_id uuid`, `payload_hash`, `processed_at`, with unique `(business_id, operation_id)`.
- The sale and stock-adjustment RPCs must accept `operation_id` and return the original result for a duplicate request. This is the production idempotency guarantee; until added, GROZI leaves uncertain requests in **Needs review** rather than silently retrying.

### `neighbourhood_demand_contributions`

Avoid using raw sales rows for the pulse. A scheduled trusted job should write only coarse, privacy-safe contributions:

- `area_cell`, `product_group`, `period_start`, `period_end`, `merchant_token`, `capped_unit_count`.
- `merchant_token` must be a rotating HMAC generated server-side, never a business ID or user ID.
- Cap/round counts before aggregation and do not persist customer data.

Expose a `security definer` RPC/view `get_neighbourhood_demand_pulse(area_cell)` that returns only `product_group`, aggregate current/baseline totals, direction, participant count, and confidence **where distinct participant count >= 3**. It must never return tokens or store-level rows. Revoke direct table access from `anon` and `authenticated`.

### `whatsapp_order_imports`

- Store only merchant-authorised imports. Save a salted source hash and minimal parsed draft; do not persist full chat content by default.
- Fields: `business_id`, `consent_confirmed_at`, `source_type`, `source_hash`, `parsed_lines jsonb`, `status`, `created_by`, timestamps.
- Live webhook support requires configured Meta credentials, signature verification (`X-Hub-Signature-256`), replay protection, consent/opt-in records, and server-side product matching. Do not enable it otherwise.

### `shelf_inspections`

- Save an image only after explicit merchant consent, using a private Storage bucket and a short retention policy.
- `business_id`, optional product ID, source image path, model/provider/version, confidence, observed shelf-gap bands, `confirmed_by`, `confirmed_at`.
- Storage policy must permit read/write only when the caller is a member of the owning business. Never make shelf images public.

## Server validation requirements

1. Validate IDs belong to the caller’s business before every mutation.
2. Reject expired products from promotion and markdown workflows.
3. Enforce the configured margin floor server-side before publishing a markdown.
4. Validate uploaded image MIME, byte size, decoded dimensions, and strip/ignore EXIF before provider processing.
5. Rate-limit imports, vision-provider calls, and webhook endpoints.
6. Record explicit actor, source, and immutable before/after values for stock mutations.

## Current safe demo behavior

The new page labels its neighbourhood pulse as demo data. It intentionally does not claim a live multi-merchant feed or a live WhatsApp integration. Client-side photo analysis and barcode lookup are advisory; all stock mutation remains an explicit merchant action.
