# Milestone 05 — FLIXIO Sparks

FLIXIO's first distinctive creator-first experience is a creative relay. Instead of only collecting likes, people select one of three collaborative briefs (Through your lens, Build Zimbabwe, Remix the idea), contribute, and build on a previous approved contribution.

- The public design preview lets visitors create and extend their own contributions locally, with no simulated community activity or fabricated counts.
- The connected workspace stores the Spark identifier and optional parent contribution in the existing Supabase moderated posts table. The API validates the brief and topic; the database permits only approved, visible parents in the same Spark, protects ownership and prevents self-approval or user edits. Parent deletion detaches the continuation rather than deleting its author's work.
- A separate Spark feed avoids mixing regular posts with creative relays. The owner can see pending contributions, other approved members only see approved contributions. No unrestricted account signup, public feed, live chat, image/video upload or earnings are enabled.
- Deep dark colour, refined Outfit/DM Sans typography, compact mobile navigation, CSS transitions and reduced-motion support. No third-party fonts, video backgrounds, paid services or new providers.

The SQL regression uses embedded PostgreSQL (PGlite) to test cross-user visibility, pending parents, wrong-brief parents, self-approval, invalid Spark IDs and topics, unauthorized edits, nonmembers, and parent deletion. The connected browser regression mocks Auth and Data API; real two-account acceptance testing remains a release requirement.
