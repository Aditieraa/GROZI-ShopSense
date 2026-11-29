# Security Summary

GROZI keeps secrets out of browser bundles and uses server-side handlers for Groq AI, voice,
weather and WhatsApp webhook verification.

## Controls

- Zod request validation
- Per-IP API rate limiting
- Medical and prescription promotion guardrails
- Cost-floor discount validation
- Expired-batch promotion and sale blocks
- CSV formula-injection neutralization
- MIME and size limits for uploads
- CSP, HSTS, `X-Frame-Options: DENY`, `nosniff` and Permissions-Policy
- Supabase authentication, PostgreSQL transactions and business-scoped RLS
- Prompt-text sanitization and deterministic fallbacks
- Scheduled-alert execution fails closed without a configured shared cron secret.

## Secret handling

- Never commit `.env`, `.env.local`, API keys or service-role credentials.
- `VITE_SUPABASE_*` values are browser-safe Supabase configuration.
- Groq and Supabase service credentials must remain server/Edge Function secrets.
- Rotate any key that was ever exposed outside a trusted secret manager.
