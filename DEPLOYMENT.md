# GROZI Deployment & Database Setup Guide

## 1. Environment Variables

Client-safe variables (prefix `VITE_`):

- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Supabase publishable or anon key

Server-only secrets (**never** prefix with `VITE_` or commit to git):

- `GROQ_API_KEY` — Groq API key for AI Copilot & Marketing Studio
- `GROQ_MODEL` — Defaults to `qwen/qwen3.8-27b`
- `SUPABASE_SERVICE_ROLE_KEY` — Required only by `scheduled-alerts` Edge Function / admin tasks
- `SCHEDULED_ALERTS_CRON_SECRET` — Optional but strongly recommended shared secret for the scheduled-alerts cron request
- `ML_SERVICE_URL` — Optional URL of Python FastAPI `ml-service`
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN` — Required only when registering the optional Meta webhook
- `WHATSAPP_WEBHOOK_APP_SECRET` — Required only when registering the optional Meta webhook; verifies `X-Hub-Signature-256` server-side

The optional WhatsApp endpoint is `GET/POST /api/integrations/whatsapp/webhook`. Both secrets are
required before Meta verification can succeed. Signed callbacks are acknowledged but do **not**
create orders until a consent-aware business mapping, idempotency ledger, and authenticated
inventory RPC are configured. Until then, use GROZI's authorised manual/export order workflow.

---

## 2. Database Setup (Supabase PostgreSQL)

### Option A: Supabase CLI

```sh
npx supabase login
npx supabase link --project-ref sfcmilcraphjzvmvlgds
npx supabase db push --remote
```

All 4 migrations (schema, RLS/views, transactional RPCs, and the `seed_demo_grocery_store` RPC) are included under `supabase/migrations/`.

### Option B: Supabase Dashboard SQL Editor

Run these files in order inside **Supabase Dashboard -> SQL Editor**:

1. `supabase/migrations/202611290001_schema.sql`
2. `supabase/migrations/202611290002_rls_and_views.sql`
3. `supabase/migrations/202611290003_rpc_transactions.sql`
4. `supabase/seed.sql`

### Auth Redirect URLs

In **Supabase Dashboard -> Authentication -> URL Configuration**, add:

- `https://<your-deployed-domain>/workspace/overview`
- `https://<your-deployed-domain>/reset-password`

---

## 3. Deploy Supabase Edge Functions

Set server secrets and deploy all 4 Edge Functions:

```sh
npx supabase secrets set GROQ_API_KEY="your-groq-key" GROQ_MODEL="qwen/qwen3.8-27b"
npx supabase functions deploy ai-copilot
npx supabase functions deploy ai-promotions
npx supabase functions deploy ml-intelligence
npx supabase functions deploy scheduled-alerts
```

To schedule `scheduled-alerts` hourly via `pg_cron` or Supabase Cron:
Invoke `POST https://<project-ref>.functions.supabase.co/scheduled-alerts` on a recurring cron schedule (`0 * * * *`).

---

## 4. Deploy Frontend & TanStack Start Server

```sh
npm run build
```

Deploy `.output` (Nitro / Cloudflare / Node / Vercel / Netlify) with `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `GROQ_API_KEY`, and `GROQ_MODEL` configured in your hosting provider's environment settings.

---

## 5. Optional Python FastAPI ML Service (`ml-service/`)

```sh
cd ml-service
python -m venv .venv
.venv\Scripts\activate  # or source .venv/bin/activate
pip install -r requirements.txt
pytest
uvicorn main:app --host 0.0.0.0 --port 8000
```
