# FLIXIO account enrollment
Public email/password registration, resend confirmation and reset are exposed through the existing connected landing page. Password creation requires at least ten characters and matching confirmation; credentials and callback sessions remain in memory. Confirmation links instruct users to sign in rather than retaining the callback session. Recovery accepts the Supabase recovery callback in memory, strips its tokens from the address bar and clears the session after password change. The callback must be the user's own project and exact FLIXIO origin.
 
## Production configuration (dedicated FLIXIO project)
- Keep email signups enabled and **Confirm email enabled**; do not use automatic confirmation to bypass delivery.
- In Supabase Auth URL Configuration set Site URL to `https://flixio-staging.onrender.com/` and allow precisely `https://flixio-staging.onrender.com/?auth=confirmed` and `https://flixio-staging.onrender.com/?auth=recovery`.
- Configure an operator-controlled custom SMTP sender. The built-in sender cannot deliver to arbitrary public users. Do not reuse Lodge credentials, disable confirmation, paste secrets in chat, or increase the paid plan for this feature. Test one real verified-account signup and recovery before public acquisition.
- Apply the public registration migration before enabling the app. Its trigger enrolls an email-confirmed non-anonymous user once, with a private receipt preventing automatic re-enrollment after membership is revoked. Existing memberships are preserved. No browser authority to write memberships; no changes to post, media or voting RLS. Accounts or posts are not public to anonymous visitors. Operator moderation is still required.
- Before broad rollout, configure abuse protection and rate limits, publish the actual community and privacy policies, and perform two-account hosted signup, upload, moderation and removal testing.
 
## Verification
PGlite tests cover unconfirmed and anonymous users, initial confirmation, direct membership insert denial, pending and approved posts, and no automatic re-enrollment after revocation. Browser tests mock Auth signup, resend, recovery, callback URL cleanup and no persistent auth credentials. These tests do not establish public SMTP delivery or a real email's ownership.
