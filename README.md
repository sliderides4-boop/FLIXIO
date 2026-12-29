# FLIXIO

A social networking product being restarted from a clean foundation.

**Product owner:** Isaac Madungwe  
**Initial market:** Zimbabwe  
**Initial clients:** Android and responsive web  
**Working principle:** user control, creator independence, transparent governance, privacy and safety.

## Current status

This repository was empty when inspected on 2026-12-25. The initial foundation was documentation only. Milestone 02 introduces the working local design preview and closed-preview API foundation described below; no production deployment is claimed.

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

Repository reconnaissance is documented in [Milestone 01](docs/delivery/MILESTONE_01.md). The new implementation and acceptance gates are in [Milestone 02](docs/delivery/MILESTONE_02.md).

## Status reporting

Each checkpoint must report:
- Work completed and exact files changed
- Tests run and their results
- Known risks and unresolved questions
- Next milestone and acceptance criteria

A feature is not complete because its screen renders. It must work end-to-end and pass its tests.

## Working design preview (Milestone 02)

This branch includes an interactive, mobile-first FLIXIO **local design preview** plus a closed-preview Python API foundation. It is not a production social network. No real account, messaging, payouts or shared community data are connected.

### Run the web preview

Install Node.js 24 and use these commands (Windows PowerShell or Linux):

```sh
cd apps/web
npm ci
npm run dev
```

Open the local URL printed by Vite. Use `npm run build` and `npm run preview` for a production-bundle preview. Try creating a post, following a creator, saving a post, editing your demo profile, switching themes and reporting/hiding content. Local data can be reset under Settings.

### Backend and verification

The separate FastAPI adapter is intentionally closed by default. Install Python 3.12 dependencies with `python -m pip install -r backend/requirements.txt`; from `backend`, run `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`. Only `/api/health` is reachable without an approved identity. Do not use unrelated projects or a Supabase secret key. The dedicated staging migration is in `supabase/migrations`.

Tests: `npm test` in `apps/web` runs PostgreSQL RLS checks; `python -m unittest discover -s tests -v` in `backend` runs API checks. The browser regression uses Playwright Python against a running preview (`python apps/web/tests/browser.py` from the root, default port 4176). Install Playwright and Chromium first. CI performs these checks on a clean environment.

See [Milestone 02](docs/delivery/MILESTONE_02.md) for scope, known gaps and the next acceptance gates.

## Connected staging workspace

The connected mode uses Supabase Auth and the Python API, not local demo data. Build the web bundle, then run the combined local server:

```sh
cd apps/web
npm ci
npm run build
cd ../../backend
python -m pip install -r requirements.txt
python run_local.py
```

Copy `.env.template` to the ignored `.env` and set the dedicated project URL and its **publishable** key (never a secret/service-role key). The local server reads those two values. On a host, set the same environment variables in its secret/environment settings. Open http://127.0.0.1:8000. Without configuration the design preview remains local-only; configured mode shows a separate sign-in screen.

No customer or staff data from other projects is used. Public staging is hosted at https://flixio-staging.onrender.com/. Public self-service email/password registration, confirmation resend and password recovery are supported. Auth confirmation must remain enabled; a confirmed new email account is enrolled once by a private database trigger, not by client-supplied metadata. Revocation is preserved. Configure custom SMTP and the exact FLIXIO callback URLs before inviting the public; built-in Supabase email delivery is restricted. Only verified enrolled members can access the feed. Regular video posts and Premiere submissions use private storage and moderation; live photos, social graph, messaging, video calls and payments are not enabled. The demo is public; real content is visible only to members.

The dedicated hosted project was initialized using the provider's tracked migration versions; the migration filenames now match the recorded versions. Do not replay already applied migrations or force-repair history. See [Staging integration notes](docs/delivery/MILESTONE_03.md).

### Unfold (interactive stories)
The next preview prioritizes creator-made branching episodes, with no-cost fictional originals and a guided story editor. The new story column requires supabase/migrations/20261228172402_flixio_unfold.sql before deploying this revision. See [milestone six](docs/delivery/MILESTONE_06_UNFOLD.md) for the product hypothesis, data protections and validation scope.


### FLIXIO Split
Open an interactive original and choose **Play together** to compare two independent players' endings on one screen. For built-in originals on the hosted app, a finished route can be shared as a Split invitation using the mobile share sheet (where supported) or a copied link. The recipient plays first and then sees the comparison. Private user content is never included in these public links. No new service or paid dependency is needed. To produce a standalone offline local-play preview after building, run `python apps/web/scripts/export_preview.py /tmp/flixio-preview.html`; offline play and authoring work without network access, and hosted-only invitations are hidden.

Split participants can also save a spoiler-free result image offline. A recipient of a hosted built-in invite may explicitly share an editable receipt back, with an invitation-free comparison link and spoiler gate. The link does not authenticate either player and cannot expose private creator content. No result messages are sent automatically.

### Split Crew
Select an episode on the Crew home card and play with three or four friends. One-screen Crew works offline; for hosted built-in stories, Across phones is a sequential link relay, not a real-time room. The last player can share a spoiler-gated group result link. Results are not verified votes or personal profiles. A spoiler-free group image export works on device.
