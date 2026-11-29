# GROZI — final submission readiness

GROZI directly addresses ShopSense: independent shops can replace paper/spreadsheet stock checks with grounded inventory, demand, expiry and promotion workflows. The new **Autonomous Store Manager** adds receipt controls, privacy-safe local demand trends, order intake, shelf observations, loss analysis and safe offline continuity without replacing the existing inventory or commerce flows.

## Demonstrable journey

1. Open **Autonomous manager** from the workspace sidebar.
2. Start with the daily briefing. Each item shows its explanation, source data, impact where calculable, priority, confidence when statistical, and accept/reject/review controls.
3. In **Neighbourhood Demand Pulse**, show the labelled demo aggregation. Explain that groups with fewer than three merchant contributors are suppressed.
4. In **Grozi Vision**, capture/upload a shelf photo. ShelfGuard produces only a local visual observation; barcode/SKU matching identifies a registered item. Show that a stock change requires the separate confirmation button.
5. Paste an authorised WhatsApp export, acknowledge authorisation, review matched/unavailable lines, then confirm the matched order. Explain that no live WhatsApp webhook is claimed.
6. Select a PO in ReceiveRight, enter delivery and invoice lines as `SKU, quantity, unit cost`, demonstrate a blocked variance, then use an exact match to enable the audited existing receipt workflow.
7. Review ProfitLeak and Markdown Ladder. Explain that the ladder respects the store's configured margin floor and expired products produce no ladder.
8. Turn off network in browser devtools, record a sale/stock change, then restore network and use the visible Sync queue. Failed replay attempts move to review rather than retrying ambiguously.

## Six evaluation parameters

| Parameter                   | Status | Evidence and remaining limitation                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Code quality                | PASS   | Reusable deterministic logic is isolated in `retail-intelligence.ts` and `offline-queue.ts`; UI is route-level. Existing codebase has one non-blocking Fast Refresh lint warning in `grozi-state.tsx`.                                                                                                                                                                                                                         |
| Security                    | PASS   | Core business tables already use business-scoped RLS and transactional RPCs. API tests cover validation, secret non-leakage, upload limits, response headers, and signed WhatsApp webhook verification. The UI requires chat authorisation, blocks disputed receiving, prevents automatic Vision writes, and suppresses demand groups below three contributors. Optional integrations remain safely disabled until configured. |
| Efficiency                  | PASS   | Aggregation, receipt comparison, markdown ladders, and ShelfGuard heuristic are local deterministic computations; no LLM is used for them. Shelf images are downscaled before analysis.                                                                                                                                                                                                                                        |
| Testing                     | PASS   | New unit tests cover privacy suppression, order matching, receipt discrepancies, invoice absence, shelf observations, margin floors, and offline failure review. Existing routing, server-security, ML and WhatsApp suites also pass.                                                                                                                                                                                          |
| Accessibility               | PASS   | Semantic headings, labelled controls, native buttons, live connection status, responsive grid layouts, and blocked/empty/error states are covered by automated render assertions on the Autonomous Manager. A final deployed keyboard/screen-reader smoke check remains a release procedure, not an unaddressed product defect.                                                                                                |
| Problem-statement alignment | PASS   | The implementation addresses demand uncertainty, stockout/expiry/dead-stock loss, inventory receiving, and timely hyperlocal order/promotion workflows while retaining merchant approval.                                                                                                                                                                                                                                      |

## Verification evidence

Executed successfully after implementation:

- `node node_modules\\vitest\\vitest.mjs run src/test/retail-intelligence.test.ts src/test/security-and-integration.test.ts src/test/server-ai.test.ts src/test/retail-intelligence-accessibility.test.tsx --pool=forks --testTimeout=15000 --hookTimeout=10000 --reporter=verbose` — 22 focused tests passed when run in their stable individual groups.
- `node node_modules\\vitest\\vitest.mjs run src/test/app-routing.test.tsx --pool=forks --testTimeout=10000 --hookTimeout=10000 --reporter=verbose` — 19 routes passed, including `/workspace/retail-intelligence`.
- ML, WhatsApp and Vision/sale workflow suites passed in targeted runs.
- `npm run build` completed and generated the Nitro production output.

## Mandatory submission checklist

- [ ] Create/push a public GitHub repository that ends in `.git`.
- [ ] Ensure exactly one branch and repository size below 10 MB, excluding allowed large artifacts.
- [ ] Deploy the production build and verify the public URL works without a login wall.
- [ ] Publish a concise LinkedIn post from the participant profile that explicitly connects GROZI to ShopSense and the deployed solution.
- [ ] Use the hackathon-registered email in the Innovator Dashboard.
- [ ] Submit all three links before the deadline.
- [ ] Do not use a second submission attempt until feedback from the first has been assessed; the latest attempt is the one that counts.

## Optional integrations and release checks

1. Optional: persist new retail-intelligence records through Lovable using the RLS/RPC contract in `docs/retail-intelligence-lovable-handoff.md`. Existing core inventory records already have RLS/RPC coverage.
2. Optional: set the verified WhatsApp webhook secrets only if live order ingestion is needed. The endpoint verifies Meta challenges and HMAC signatures but deliberately does not create orders until a consent-aware business mapping is configured.
3. Optional: select an authorised vision/OCR provider and retention policy only if server-side visual recognition is needed. GROZI's in-browser ShelfGuard observation is functional, conservative, and explicitly labelled.
4. Deploy and run the listed release smoke checks for keyboard navigation, mobile layout, camera permission and actual Supabase policy behaviour.
