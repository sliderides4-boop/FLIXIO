# FLIXIO Delivery Roadmap

## Stage 0 — Repository and product foundation
- Inspect existing files, branches, commits, workflows and repository settings.
- Record baseline and identify whether this is a blank or existing codebase.
- Establish product charter, research protocol, architecture, security baseline and contribution workflow.
- No deployment.

Exit: repository audit and foundation documents reviewed.

## Stage 1 — Technical skeleton
- Select final stack and environment configuration.
- Add backend health endpoint and API versioning.
- Add web shell and Android shell.
- Add database migrations and local development instructions.
- Add CI for linting, formatting, type checks and tests.

Exit: clean setup works on Windows; Android build runs on a supported test device; web build works locally; CI passes.

## Stage 2 — Identity and profiles
- Registration/login, account recovery, profile and privacy settings.
- Server-side authorization and abuse rate limits.
- Security and integration tests.

Exit: authenticated user journeys pass on web and Android.

## Stage 3 — Core social graph and posts
- Follow relationships, posts, comments, likes and feed.
- Start with chronological/following feed.
- Image upload pipeline with quotas and moderation state.
- Accessibility and low-bandwidth checks.

Exit: core social loop works end-to-end.

## Stage 4 — Trust and safety
- Report, block, mute, moderation queue, policy notices and appeals.
- Audit logging and incident response.
- Age-appropriate safeguards.
- Safety testing.

Exit: operational safety workflows tested before broad user-generated-content launch.

## Stage 5 — Messaging and notifications
- Message requests, one-to-one messaging, notifications and abuse controls.
- Explicit privacy model and documented encryption claims.
- Rate limits and delivery tests.

Exit: messaging security and abuse scenarios pass.

## Stage 6 — Creator tools (non-financial first)
- Creator profiles and analytics.
- Subscription product definitions and campaign workflows.
- Earnings/transaction records in sandbox or non-redeemable test mode only.

Exit: creator flows are usable without creating unfunded payout obligations.

## Stage 7 — Payments readiness
- Local provider assessment and commercial approval.
- Legal and tax review.
- Webhook verification, idempotency, ledger and reconciliation.
- Refund, chargeback, fraud and payout controls.

Exit: written approval and end-to-end sandbox evidence. Real payments remain disabled until authorized.

## Stage 8 — Controlled beta
- Small invited pilot.
- Operational metrics and feedback.
- Load, backup restoration, accessibility and security review.
- Incident and support process.

Exit: beta acceptance criteria met.

## Stage 9 — Public launch and expansion
- Public release only after compliance and operational gates.
- Zimbabwe market validation.
- Separate country assessment before international expansion.

## Change control

Each stage uses a short-lived feature branch and pull request. The default branch remains stable. Every PR includes purpose, scope, tests, security/privacy impact, screenshots for UI changes and rollback notes.
