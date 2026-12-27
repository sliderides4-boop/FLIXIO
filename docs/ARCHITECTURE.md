# FLIXIO Architecture (Provisional)

## Architecture style

Start with a modular monolith and shared API. Do not split into microservices until measurements demonstrate a need.

## Clients

### Android
- Flutter.
- Secure token handling using platform-backed secure storage.
- Local cache limited to data needed for a responsive experience.
- Upload retry and clear network/error states.
- Android accessibility and supported-device testing.

### Web
- React + TypeScript.
- Responsive progressive web app.
- Shared API contracts with Android.
- Accessible keyboard and screen-reader interactions.
- Secure session handling; avoid storing long-lived credentials in localStorage.

## Backend
- Python + FastAPI.
- Modules: identity, profiles, social graph, posts, media, feed, comments, messaging, notifications, moderation, creator tools and billing records.
- Validate input at API boundaries.
- Enforce authorization server-side for every private resource.
- Use rate limits and abuse controls for authentication, posting, messaging and uploads.
- Generate API documentation from versioned schemas.

## Data
- PostgreSQL as the authoritative store.
- Versioned SQL migrations.
- Foreign keys and constraints for integrity.
- Explicit data classification and retention policy.
- Separate operational records from financial ledger entries.
- No client-side direct writes to privileged financial or moderation tables.

## Media
- Object storage, not database blobs, for image/video bytes.
- Short-lived signed upload/download URLs.
- Verify MIME type and file signature; do not trust file extensions.
- Enforce upload size, duration, quota and rate limits.
- Malware/content scanning and moderation workflow before broad distribution.
- Strip unnecessary metadata where appropriate.
- Generate thumbnails and adaptive variants asynchronously.
- Set storage lifecycle and deletion policies.

## Realtime and background work
- Start with managed realtime/database capabilities only where suitable.
- Use background jobs for media processing, email, notifications and cleanup.
- Jobs must be idempotent, retryable and observable.
- Do not make message delivery or payment state depend on a client assertion.

## Payments boundary
- First implement payment-provider sandbox adapters and an internal ledger design.
- Verify provider callbacks server-to-server and reconcile transactions.
- Use idempotency keys and append-only double-entry accounting.
- No real-money collection, creator balances redeemable for cash or payouts until provider approval, legal review, adult-authorized business arrangements and operational controls are confirmed.
- Never store card numbers or payment credentials.

## Deployment
- Keep local, preview and production environments separate.
- Secrets belong in deployment secret stores, never Git.
- Automated migrations must be reviewed and reversible where practical.
- Backups and restoration tests are required before public beta.
- Measure database, storage, bandwidth, email, moderation and support costs.

## Provisional stack

- Flutter: Android
- React + TypeScript: web
- FastAPI: backend
- PostgreSQL: primary database
- Supabase: candidate managed database/auth/realtime provider, subject to a privacy and cost review
- Cloudflare R2: candidate object storage, subject to region, data processing and cost review
- GitHub Actions: CI
- Hosting: select after a measured cost and regional availability review

These are proposals, not deployed services or final vendor commitments.

## Architecture decision gates

Before implementation, confirm:
1. Existing repository state and default branch.
2. Whether Supabase Auth or custom FastAPI auth is selected; do not run two competing identity systems.
3. Media storage region, data residency and deletion requirements.
4. Android/web API contract and schema versioning.
5. Minimum supported Android and browser versions.
6. Hosting budget and operational ownership.
