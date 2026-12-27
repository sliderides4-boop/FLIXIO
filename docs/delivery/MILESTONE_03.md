# Milestone 03 — Supabase-connected closed preview

## Delivered
- A new, empty Supabase project in the owner's newly connected account was initialized with the reviewed members and text posts schema; neither SLIDE nor Lodge was altered.
- The API exposes only a publishable key and project URL at /api/public-config, serves the frontend on the same origin, denies unauthenticated and unapproved users and marks API responses no-store.
- Sign-in uses the maintained Supabase client with in-memory sessions. The live workspace does not show sample posts or use demo local storage. It supports reading approved posts, submitting text for moderation, filtering and deleting one's own posts.
- A separate design-preview switch is available at sign-in; logout drops live content before returning to the demo. Supabase client code is lazy loaded so the fixture preview does not download that bundle.
- Existing local demo, posters and test coverage are preserved.

## Hosted database
- Verified both tables RLS enabled, anonymous SELECT denied, ordinary users cannot override moderation status or update the table, and no users/posts were present.
- Revoked unnecessary execute permission on the provider-created public RLS event-trigger function from API roles. Function and event trigger remain installed. Security advisors now report no lints; unused-index INFO on a new empty database is expected.
- Migration versions align to hosted connector history (20261227174624 and 20261227174644). Keep project-specific config outside Git. No customer records, passwords, service keys or secrets committed.
- Direct requests to hosted Auth settings worked and anonymous table access was denied. The local FastAPI app served the connected screen, rejected an invalid live token using the cloud environment's network proxy in the test harness, and switched to the local design preview. The app itself keeps direct HTTPS transport configured.
- Public staging is deployed on Render. Provider signup remains enabled per the owner’s explicit instruction; the app does not offer registration and the membership gate denies nonmembers. Public design preview is separate from the approval-gated live feed.
- Auth and feed UI browser regression uses mocked Auth and Data API; it is not a live account login test. Actual invite/member login and two-account authorization remain required. Do not claim a launched or production-ready network.

## Next gates
1. Provision two consenting owner-controlled test users using supported Supabase Auth administration without sending external invites; allowlist only verified account IDs. Confirmed test passwords verify authentication and authorization, not email delivery. Use real Auth flows, never invent or alter Auth records with migrations, and avoid emailing fabricated addresses.
2. Verify both actual users can sign in, one cannot read another's pending post, approval exposes it to approved preview users, and cross-account mutation fails. Verify sign-out and refresh. Keep moderation a controlled operator action.
3. Add durable profiles/social features, media storage, reports and moderator workflow, transport and account deletion protections before any production onboarding.
