# FLIXIO Security and Safety Baseline

## Standards

Use OWASP ASVS 5.0 as a verification checklist for the web/API application. Use platform security guidance for Android and secure development practices for dependencies and CI.

## Identity and sessions

- Use a maintained authentication implementation; do not invent password hashing or token cryptography.
- Hash passwords with a modern password-hashing algorithm through a vetted library if password authentication is used.
- Require email verification where appropriate and provide safe account recovery.
- Use short-lived access tokens and protected refresh-token rotation/revocation.
- Rate-limit login, signup, recovery and verification endpoints.
- Protect against credential stuffing and account enumeration.
- Never log passwords, tokens, reset links or private message contents.

## Authorization and privacy

- Deny by default.
- Enforce object-level authorization on every API request.
- Private accounts and private content must be checked server-side.
- Prevent insecure direct object references.
- Use least-privilege service roles and database policies.
- Define retention and deletion workflows.
- Provide clear privacy controls and a documented data export/deletion process.

## User-generated content

- Treat text, URLs, images, video, filenames and metadata as untrusted.
- Validate and normalize inputs.
- Escape output and prevent stored/reflected XSS.
- Use upload limits, file signature checks, safe media processing and malware scanning.
- Rate-limit comments, follows, messages and reports.
- Provide report, block, mute and appeal flows.
- Keep an auditable moderation action history.
- Require human review for high-impact or ambiguous enforcement decisions where practical.

## Messaging

- Do not describe ordinary transport encryption as end-to-end encryption.
- Do not claim end-to-end encryption until the protocol, key lifecycle, multi-device behavior, backup behavior and independent review are complete.
- Provide message requests, blocking and abuse reporting.
- Restrict unsolicited bulk messaging and automation.
- Establish a documented approach to reports involving message content.

## Payments and creator records

- Keep provider credentials server-side.
- Verify webhooks using provider-supported signatures and replay protection.
- Use idempotency keys.
- Maintain append-only double-entry ledger records.
- Reconcile provider settlements and refunds.
- Separate pending, available, held, reversed and paid states.
- Do not credit earnings from screenshots or client callbacks.
- Do not enable real payouts until legal, provider, identity, tax, fraud and operational reviews are complete.

## Child and vulnerable-user safety

- Define and publish age eligibility and community standards before onboarding.
- Apply age-appropriate privacy and contact defaults.
- Provide accessible reporting and blocking.
- Establish escalation procedures for exploitation, threats and imminent safety concerns.
- Do not target minors with creator monetisation or manipulative engagement mechanics.
- Do not allow unmoderated direct contact between adults and minors.
- Confirm applicable child-safety and platform-store requirements before release.

## Secrets and supply chain

- Never commit .env files, keys, service-role tokens or production exports.
- Use secret scanning and dependency scanning in CI.
- Pin and review dependencies.
- Apply least privilege to CI credentials.
- Do not run untrusted pull-request code with production secrets.
- Maintain an incident response contact and process.

## Release gates

No public release with:
- Critical or high-severity unresolved security defects.
- Broken authorization tests.
- Unverified payment state transitions.
- No tested backup restoration.
- No reporting/blocking/moderation workflow for UGC.
- No privacy notice or account deletion process.
