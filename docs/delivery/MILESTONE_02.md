# Milestone 02 — Working web experience and closed-preview API

## Repository audit (2026-12-27)
- Main at `d408ffc`: README only; no previous application code, backend, tests or deploy.
- `chore/foundation-docs` at `250cd16`: nine documents / configuration files. Existing [draft PR #1](https://github.com/sliderides4-boop/FLIXIO/pull/1) covers documentation only.
- Existing documents preserved. This branch builds on that work. Avoid merging the older PR independently once this branch is integrated.
- No dedicated FLIXIO Supabase project existed among the connected projects. Two unrelated projects were active. No other project's data, credentials, or capacity was reused.

## Implementation
- React/TypeScript and Vite; responsive dark/light design with original lime FLIXIO mark, local illustrative photos, feed tabs, creator discovery, post creation (text and bounded local image), comments, likes, bookmarks, follow, profile edit, search, filters, report/hide/block, settings and reset.
- Demo state is local to the browser. It is not an account, messaging service, shared community or moderation queue. Sample profiles are fictional. No personal data should be entered.
- FastAPI closed-preview adapter validates Supabase Auth identity, verified email and membership; reads and creates moderated text posts using each tester's bearer token and a publishable key, never a privileged service key. Database grants + RLS provide an independent boundary. New posts are pending until an operator reviews them. This adapter is not yet wired to the design preview; it has no public deployment.
- Creator studio uses local demo counts only. No false live earnings. Messaging screen explains that chat, typing indicators, audio/video and E2EE are not online.

## Checks
- TypeScript build / production asset generation.
- Browser flows (desktop 1440 x 1000, mobile 390 x 844), persistence, feed actions, profile, search, reporting, theme and navigation.
- Ten FastAPI tests with mocked Supabase upstream.
- Executed migration and access/ownership/moderation tests against embedded Postgres with simulated Auth roles. A real Supabase staging environment remains required for full integration verification.
- npm production audit. CI defines repeatable checks and stores the built preview artifact. No production deployment job.

## Next release milestones
1. Connect a dedicated FLIXIO staging project, with public signups disabled; invite two consenting test users, apply migration, run Supabase advisers and actual cross-account authorization tests.
2. Wire the preview UI to authenticated feed and profile APIs; test email verification and recovery. Add explicit privacy/visibility controls, durable reporting review and deletion/export before real community use.
3. Object storage with signed uploads, MIME/signature validation, limits, moderation and abuse protection. Then build Flutter Android against the same versioned API.
4. Realtime messaging with contact controls; evaluate a reviewed E2EE protocol and multi-device key lifecycle. Build accessible typing indicators, voice and video only after protocol, abuse and call-network feasibility tests; never label TLS-only sessions as E2EE.
5. Prepare payment sandbox and ledger; keep real subscriptions and payouts off until approvals and reconciliation are verified.

No payment, paid service, public user onboarding or production deployment has been authorised by this change.
