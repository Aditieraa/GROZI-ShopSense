# GROZI — Smart Inventory. Smarter Commerce.

**Built for PromptWars × TechVanza — ShopSense: AI-Powered Inventory & Hyperlocal Promo Assistant.**

GROZI — AI-Powered Inventory & Hyperlocal Promo Assistant for PromptWars × TechVanza. A complete ShopSense implementation for independent groceries, kiranas, bakeries, pharmacies, and boutiques, featuring FEFO inventory management, batch-level expiry protection, stock triage, demand forecasting, dead-stock detection, supplier reorders, supplier returns, POS sales, UPI payment QR setup, expense tracking, monthly/yearly turnover reports, WhatsApp promotions, printable QR posters, customer storefront with cart and favorites, barcode/QR scanning, voice-first regional guidance, Google sign-in support, Hindi/Hinglish/regional-language copy, AI medical and prescription safeguards, offline sync, Supabase PostgreSQL/RLS, transactional workflows, PDF/CSV reports, and a no-login public demo.

## Public Evaluation Links

- **Production deployment**: https://grozi-shopsense.vercel.app
- **Public customer storefront**: https://grozi-shopsense.vercel.app/shop
- **GitHub repository**: https://github.com/Aditieraa/GROZI-ShopSense
- **No-login demo**: https://grozi-shopsense.vercel.app/workspace/overview
- **LinkedIn submission**: https://www.linkedin.com/posts/aditi-talekar-27a142262_promptwars-techvanza-shopsense-ugcPost-753278052251497473-HYoC

---

## ShopSense Problem-to-Solution Alignment

| Neighbourhood Shop Challenge                          | GROZI Production Implementation                                                                                                                                                                                                                                                                                                                         |
| :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Manual inventory tracking on paper/spreadsheets**   | Real-time CRUD catalog, multi-batch FEFO tracking, CSV import/export (`src/lib/grozi-data.ts`), live universal webcam & image barcode/QR scanning (`@zxing/library` + `BarcodeDetector` in `src/components/grozi/grozi-vision-page.tsx`), and auditable stock movement ledger.                                                                          |
| **Dead stock & slow-moving inventory**                | Automated dead-stock detection by configurable days threshold (`detectDeadStock`), capital tied-up scoring, markdown ladders, and clearance bundles (`src/lib/ml-engine.ts`, `src/lib/retail-intelligence.ts`).                                                                                                                                         |
| **Missed product expiry dates**                       | Batch-level expiry triage (`expired`, `critical_3d`, `high_7d`, `watch_15d`), strict server/UI blocks preventing promotion or sale of expired batches, and an interactive expiry rescue margin simulator.                                                                                                                                               |
| **Unexpected stockouts of fast-moving items**         | Statistical & ML demand forecasting (moving average baseline, Holt double exponential smoothing with day-of-week seasonality, Ridge ensemble), holdout MAE/MAPE metrics, supplier lead-time reorder alerts, and receivable Purchase Orders.                                                                                                             |
| **Limited time/tools for WhatsApp & in-store promos** | Server-side Groq LLM copywriting (`qwen/qwen3.8-27b`) strictly grounded in in-stock, non-expired catalog pricing across English and Indian regional languages, 1-click free WhatsApp Click-to-Chat (`https://wa.me/...`), downloadable PNG posters (`1080×1920`, `1080×1080`, `1200×1600`), and printable in-store QR displays (`src/lib/whatsapp.ts`). |
| **Regional merchant accessibility & reporting**       | Dedicated voice-only regional business advisor (`whisper-large-v3-turbo` STT + `qwen/qwen3.8-27b` + TTS with optional accessibility captions), Indian festival/weather demand signals (Open-Meteo), offline operation sync queue, and CSV + formatted PDF reports (`jspdf` / `jspdf-autotable`).                                                        |

---

## Chosen Vertical, Approach & Assumptions

- **Chosen Vertical**: **ShopSense — Independent Local Commerce** (neighbourhood grocery stores, kiranas, bakeries, pharmacies, and boutiques).
- **Approach & Logic**: GROZI replaces manual notebooks and spreadsheets with an end-to-end decision loop: (1) track stock, batches, and FEFO expiry windows; (2) run statistical & ML demand forecasting (Holt double exponential smoothing + day-of-week seasonality + Ridge ensemble) to surface low-stock reorder alerts before stockouts; (3) identify near-expiry and dead-stock items, simulate safe rescue discounts above cost, and generate grounded WhatsApp + printable QR in-store promos; and (4) support multi-store isolation, UPI checkout QR generation, universal barcode/QR scanning, and a voice-first regional advisor.
- **How the Solution Works**: Built on TanStack Start (React 19 + TypeScript + SSR Nitro server), `src/lib/ml-engine.ts` and `src/lib/retail-intelligence.ts` compute store intelligence deterministically in real time, while `src/server/ai-handlers.ts` (and Supabase Edge Functions) handle server-side Groq LLM reasoning, voice STT/TTS, and Open-Meteo weather signals with strict input validation and deterministic fallbacks.
- **Assumptions Made**: Open-access Demo Mode (`/workspace/overview`) loads pre-seeded multi-store datasets (Annapurna Kirana & Fresh Mart + Sahyadri Daily Basket) with zero login barrier for immediate evaluation; monetary values default to INR (`₹`); UPI merchant VPAs stay local to the merchant's browser (`localStorage`); and camera/barcode/AI actions always require explicit merchant confirmation before mutating inventory.

---

## Architecture Overview

```text
src/
├── routes/                  # TanStack Start routes (/, /login, /signup, /reset-password, /workspace/*)
├── components/grozi/        # Modular merchant workspace views (overview, inventory, forecast, expiry, promos, vision, voice advisor, autonomous manager, suppliers, reports, settings, assistant)
├── server/ai-handlers.ts    # Server-side Groq AI handlers, Weather feed, Voice STT/TTS, & WhatsApp HMAC webhook verification
├── server.ts                # TanStack Start SSR entry + security headers (CSP, X-Frame-Options, nosniff, Permissions-Policy)
├── lib/
│   ├── supabase.ts          # Browser Supabase client
│   ├── grozi-data.ts        # Domain models, validation, Indian retail seed dataset, CSV import/formula-safe export
│   ├── ml-engine.ts         # Demand forecasting, expiry triage, discount simulator, anomaly & affinity engine
│   ├── retail-intelligence.ts # Profit leaks, markdown ladders, receiving variance & autonomous daily briefings
│   ├── offline-queue.ts     # Idempotent offline mutation queue for intermittent connectivity
│   ├── whatsapp.ts          # Free WhatsApp Click-to-Chat links, QR generator & high-res PNG poster renderer
│   ├── pdf-reports.ts       # Formatted PDF exports with summary metrics & autotable grids
│   ├── grozi-api.ts         # Supabase PostgreSQL + Storage + RPC data access layer
│   └── grozi-state.tsx      # Unified Auth + Multi-Business + Workspace state
supabase/
├── migrations/              # 22 normalized tables, strict per-business RLS, security_invoker views, & atomic RPCs
├── seed.sql                 # Clearly isolated Indian grocery demo dataset RPC
└── functions/               # Deno Edge Functions (ai-copilot, ai-promotions, ml-intelligence, scheduled-alerts)
ml-service/                  # Optional Python FastAPI + scikit-learn ML microservice
```

---

## Security, Performance & Accessibility Highlights

- **Security**: Server-side secrets kept strictly out of browser bundles; RLS enforced across all 22 PostgreSQL tables; input validation with Zod; HMAC-SHA256 webhook signature checks; rate limiting across AI/voice/weather routes; MIME/size upload bounds (`≤ 5 MB` images, `≤ 1 MB` CSV, `≤ 6 MB` audio); formula-injection neutralization on CSV exports; zero `dangerouslySetInnerHTML` in QR/UI cards; strict CSP & `X-Content-Type-Options: nosniff`.
- **Efficiency**: Route-based code splitting; dynamic import for heavy `@zxing/library` vision bundle; `useDeferredValue` debounced inventory search + 12-item pagination; deterministic offline fallback on AI/weather failures.
- **Accessibility**: WCAG AA contrast-checked lavender-white-green tokens (`src/styles.css`), skip-to-content links, semantic `scope="col"` headers, icon + text status pills (never color alone), keyboard `:focus-visible` outlines, reduced-motion support, and optional `aria-live="polite"` captions for voice outputs.

---

## Local Setup & Verification

1. **Install & configure environment**

   ```sh
   npm install
   cp .env.example .env.local
   ```

   _(Zero login barrier in Demo Mode: `/workspace/overview` runs natively with realistic store data even before connecting live Supabase credentials.)_

2. **Verify quality gates**
   ```sh
   npm run format
   npm run check
   npm run test:coverage
   npx tsc --noEmit
   npx tsc --noEmit -p supabase/functions/tsconfig.json
   npm run lint
   npm test
   npm run build
   ```

For Supabase PostgreSQL migrations, Edge Function deployment, and live hosting steps, see [DEPLOYMENT.md](./DEPLOYMENT.md).

## Submission Verification

- **Testing**: 105 Vitest tests across routing, inventory, ML, security, UPI, barcode, PDF, WhatsApp, accessibility and end-to-end workflows.
- **Lint**: zero errors and zero warnings.
- **Core domain coverage**: grozi-data 95.58%, ml-engine 94.61%, retail-intelligence 93.47%, PDF reports 96.07%.
- **Repository size**: 2.31 MB tracked source, below the 10 MB submission limit.
- **Public demo**: no-login workspace plus a public `/shop` customer storefront.
- **Security**: server-side AI/voice/weather endpoints, Zod validation, rate limiting, CSP, download security and Supabase RLS.
- **Accessibility**: skip link, semantic controls, ARIA labels/live regions, keyboard navigation and reduced-motion CSS.
- **Problem alignment**: stock triage, expiry rescue, reorder recommendations, supplier WhatsApp actions, customer cart, promotions, reports, UPI and multi-store presets.
