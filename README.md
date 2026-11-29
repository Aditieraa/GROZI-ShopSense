# GROZI — Smart Inventory. Smarter Commerce.

GROZI is a full-stack, AI-powered inventory intelligence and hyperlocal promotion platform built for independent neighborhood stores (groceries, bakeries, pharmacies, and specialty shops).

Built on the existing **TanStack Start + React + TypeScript + Vite** frontend, GROZI integrates **Supabase (PostgreSQL, Authentication, Row Level Security, Storage, Edge Functions)**, a statistical & ML demand forecasting engine (`src/lib/ml-engine.ts` + optional Python FastAPI `ml-service/`), and server-side **Groq LLM** integrations (`/api/ai/copilot`, `/api/ai/promotions`, and Supabase Edge Functions).

---

## Core Capabilities

- **Authentication & Multi-Business Isolation**: Registration, login, logout, forgot/reset password, session persistence, multi-store switching, and strict per-business PostgreSQL RLS across all 22 tables. Also includes a zero-barrier **Demo Mode** for immediate evaluation without login blockers.
- **Inventory & Batch Management**: Full CRUD, search by name/SKU/barcode, category & 6-state stock classification (`Healthy`, `Low stock`, `Out of stock`, `Overstocked`, `Near expiry`, `Dead stock`), multi-batch expiry tracking, FEFO deductions, product image uploads to Supabase Storage (`grozi-assets`), bulk CSV import with validation, and formula-safe CSV export.
- **AI / ML Core Intelligence (`src/lib/ml-engine.ts` & `ml-service/`)**:
  - **Demand Forecasting (7 / 14 / 30 days)**: Automatically selects statistical moving-average baselines for sparse data (<7 days), Holt double exponential smoothing + day-of-week seasonality (7–20 days), and Ridge/Tree ensemble models (>=21 days) with holdout MAE/MAPE and stockout date prediction.
  - **Batch-Level Expiry Detection**: Flags expired, critical (<=3d), high (<=7d), and watch (<=15d) batches with purchase value at risk. Strictly blocks expired items from sale or promotion.
  - **Smart Discount Optimization & What-If Simulator**: Projects discounted price, expected revenue, gross profit, and margin impact (labeled as estimates).
  - **Dead Stock Detection**: Surfaces slow-moving SKUs, unsold days, and tied-up capital.
- **AI Hyperlocal Marketing Studio**: Server-side Groq LLM copywriting grounded strictly in real in-stock, non-expired product prices across English and Indian regional languages (Hindi, Marathi, Tamil, Telugu, Bengali, Gujarati), downloadable SVG posters, and manual WhatsApp `wa.me` click-to-chat links.
- **Database-Grounded AI Business Copilot**: Intent classification + controlled store metric grounding + persistent `ai_chat_history`.
- **Sales, Suppliers, POs, Notifications & Reports**: Transactional POS sales recording (`record_sale_transaction`), COGS & gross profit analytics, supplier & purchase order receiving (`receive_purchase_order`), deduplicated alerts, and 7 CSV/printable reports.

---

## Architecture Overview

```text
src/
├── routes/                  # TanStack Start routes (/, /login, /signup, /reset-password, /workspace/*)
├── components/grozi/        # Preserved Lovable UI shell & integrated workspace modules
├── server/ai-handlers.ts    # Server-side Groq LLM API handlers (/api/ai/copilot, /api/ai/promotions)
├── lib/
│   ├── supabase.ts          # Browser Supabase client
│   ├── grozi-data.ts        # Domain models, validation, CSV import/export, demo seed
│   ├── ml-engine.ts         # Statistical & ML forecasting, expiry, discount, dead-stock engine
│   ├── grozi-api.ts         # Production Supabase + Edge/Server API service layer
│   └── grozi-state.tsx      # Unified Auth + Multi-Business + Workspace context
supabase/
├── config.toml              # Supabase CLI configuration
├── migrations/
│   ├── 202611290001_schema.sql           # 22 normalized tables, indexes, triggers, storage bucket
│   ├── 202611290002_rls_and_views.sql    # Strict business-scoped RLS + security_invoker views
│   └── 202611290003_rpc_transactions.sql # Atomic onboarding, POS sales, stock adjustments, PO receiving
├── seed.sql                 # Clearly marked demo grocery store seed RPC (is_demo = TRUE)
└── functions/               # Deno Edge Functions (ai-copilot, ai-promotions, ml-intelligence, scheduled-alerts)
ml-service/                  # Optional Python FastAPI + scikit-learn ML microservice
```

---

## Local Setup

1. **Install dependencies**
   ```sh
   npm install
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your values (never commit `.env.local`):
   ```sh
   cp .env.example .env.local
   ```
3. **Run development server**
   ```sh
   npm run dev
   ```

## Validation & Testing

```sh
npm test
npm run lint
npm run build
```

For full database migration, Edge Function deployment, and production hosting instructions, see [DEPLOYMENT.md](./DEPLOYMENT.md).
