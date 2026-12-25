# FLIXIO

A social networking product being restarted from a clean foundation.

**Product owner:** Isaac Madungwe  
**Initial market:** Zimbabwe  
**Initial clients:** Android and responsive web  
**Working principle:** user control, creator independence, transparent governance, privacy and safety.

## Current status

This repository was empty when inspected on 2026-12-25. The restart begins with product and engineering documentation; no application code or production deployment is claimed.

## Product strategy

FLIXIO will begin as a focused social platform, not a feature-for-feature clone of larger networks. The first release prioritizes:

- Account registration, secure authentication and profiles
- Text and image posts, with constrained video support added after media safeguards
- Following feed, likes, comments and search
- Notifications and private messaging after abuse controls are in place
- Blocking, reporting, moderation decisions and appeals
- Privacy controls, data export and account deletion workflows

Creator subscriptions, sponsorship workflows and fan support are later milestones. Real-money collection or creator payouts must not be enabled until provider approval, legal review, accounting controls and age-appropriate business authorization are in place.

## Proposed architecture

- Android: Flutter
- Web: React + TypeScript (responsive PWA)
- Backend: Python + FastAPI modular monolith
- Database: PostgreSQL (Supabase may be used for an early managed environment)
- Media: object storage with signed uploads, validation, quotas and CDN delivery
- Realtime: start with managed realtime capabilities; reassess only when measured requirements justify a separate service
- CI: GitHub Actions; tests and security checks before merge

Technology choices remain provisional until the repository and deployment constraints are audited.

## Repository layout

```text
apps/
  android/
  web/
backend/
  app/
  tests/
database/
  migrations/
  seeds/
docs/
  architecture/
  research/
  security/
  product/
  delivery/
infrastructure/
.github/
  workflows/
```

## Engineering rules

1. Inspect before changing. Preserve working code if it exists.
2. Work on short-lived branches and use pull requests.
3. Never commit credentials, tokens, private keys, production data or user exports.
4. Every feature needs acceptance criteria, tests, authorization checks and error handling.
5. Treat user-generated content and uploaded files as untrusted.
6. Do not launch private messaging or public uploads without reporting, blocking, moderation and incident-response paths.
7. Do not promise creator earnings or activate payment flows before funding and payout controls are verified.
8. Keep a written decision record when architecture or product scope changes.

## First milestone

Complete repository reconnaissance and approve the product/security baseline before introducing application code. See [Milestone 01](docs/delivery/MILESTONE_01.md).

## Status reporting

Each checkpoint must report:
- Work completed and exact files changed
- Tests run and their results
- Known risks and unresolved questions
- Next milestone and acceptance criteria

A feature is not complete because its screen renders. It must work end-to-end and pass its tests.
