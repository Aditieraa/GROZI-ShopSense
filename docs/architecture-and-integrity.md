# GROZI Architecture and Integrity

## Core boundaries

- Routes and React components present workspace workflows.
- `grozi-data.ts` owns domain types and CSV/date/stock validation.
- `ml-engine.ts` owns explainable demand, expiry and dead-stock calculations.
- `grozi-state.tsx` owns demo/offline state and coordinates mutations.
- `grozi-api.ts` owns browser-to-Supabase and server API contracts.
- Supabase RPCs execute inventory and sale changes transactionally.
- Server handlers validate AI payloads, sanitize untrusted text and enforce limits.

## Single sources of truth

- Stock status is derived from `getStockStatus`.
- Batch expiry is derived from `analyzeBatchExpiry`.
- Dead stock is derived from `detectDeadStock`.
- Discounts are validated against product cost by both the UI server contract and server AI route.
- Sale mutations in authenticated mode use `record_sale_transaction`; demo mutations remain in-browser only.

## Sale integrity

Authenticated sales should use server-derived product prices. The frontend does not send caller-supplied
sale prices to the transaction RPC. Concurrent duplicate submission in one browser session is blocked
locally while the operation is active. Database idempotency is a remaining migration-controlled
requirement and must be added through Lovable-managed migrations.

## Verification

Run `npm test -- --pool=threads --maxWorkers=1`, `npx tsc --noEmit`,
`npx tsc --noEmit -p supabase/functions/tsconfig.json`, `npm run lint`, and `npm run build`.
