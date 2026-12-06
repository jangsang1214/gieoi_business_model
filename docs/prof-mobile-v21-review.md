# Prof. mobile UI candidate — 2026-12-07

Design-review branch only; no production merge or infrastructure changes until review.
The goal is the intuitive quality of mature consumer applications, without copying
their visual identity. Keep Prof.'s own Goal → Journey → Proof → people & opportunity
model.

## What changed
- Mobile chrome: four navigation destinations and central record action, larger
  touch targets and active contrast, consolidated header; TEAM and Opportunity
  remain one tap away on the Home/Explore paths and in the own profile.
- Warm dark surface, subtle sage accent, increased mobile text sizes, clearer
  form labels, stronger focus and error visibility; no external assets or fonts
  added. CSS is a scoped last layer: full stylesheet consolidation is still due.
- Compact daily Home card, fewer duplicate compose controls; search and discovery
  shortcuts, profile links, full-height mobile record editor with focus restoration,
  Escape and Tab handling. DM thread uses the counterpart's visible profile name
  when available, and removes repeated app chrome on small screens.
- `/ui-preview` is a public, synthetic-data-only clickable design mock. It uses
  the same palette and navigation direction but is not the authenticated service.
  The sample records/messages are browser state only; no sign-in, APIs, or
  third-party content. Remove this review-only route and demo styles before
  production merge; use the branch Vercel preview to review and iterate.

## Review gate
Check actual app and preview at 320, 360, 390, 430, 768 and desktop widths;
the visual preview is not evidence of actual-device behavior. Verify no overflow,
readable labels, every critical action reachable, focus/keyboard, compose
cancel and submit, uploads, input keyboard/rotation, all languages (some existing
profile text remains only Korean), DM scrolling, real content extremes/empty
states. Existing features, RLS and DB must remain intact. No real user or QA
database writes during this design review.

Only after the owner approves this design direction: remove synthetic demo,
complete surface-by-surface visual regression and CSS cleanup, affordable
non-production E2E, authenticate email, then native packaging and release.
