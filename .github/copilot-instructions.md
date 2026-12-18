# Instructions for this workspace

Before making project changes, read `Prompt_Antigravity.md` and `PROJECT_HANDOFF.md`. The prompt contains the product requirements; the handoff records the latest inspected implementation, known blockers, and verification results.

- The user has authorized continuing through all product stages to deployment. Do not stop after each stage to request "lanjut"; stop only for a genuine user decision, external account action, or permission that cannot be handled locally.
- The user is learning. Use clear Indonesian for setup and manual dashboard steps, but implement and verify code changes directly where possible.
- Inspect the current code instead of trusting prior chat claims. Do not claim remote Supabase configuration or deployment was verified unless it actually was.
- Never ask for secrets in chat. Do not read, print, copy, or commit `.env.local`. Use `.env.example` for variable names. Keep service-role, Gemini, VAPID private, and cron secrets server-only; never use a `NEXT_PUBLIC_` prefix for secrets.
- Preserve RLS ownership checks and the single-user access model. Do not use a service-role key in browser code.
- Follow `AGENTS.md`, including reading the relevant installed Next.js documentation under `node_modules/next/dist/docs/` before changing Next.js code.
- Run focused tests for behavior changes, then `npx tsc --noEmit`, `npm test`, and `npm run build` as applicable. Report failures honestly and do not mark features complete until UI, behavior, and tests are verified.
