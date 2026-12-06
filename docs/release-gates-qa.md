# Prof. closed-beta release gates

Status: implementation/verification guide, **not a release approval**. Production project `vujsypswodybgrslhpqv` must never be used for synthetic writes. Maintain issues #33 (auth mail), #34 (safety/E2E) and #35 (pilot) until evidence is complete.

## P0 — authentication and SMTP

- Configure verified SMTP provider/sender, secure credentials and confirmation email with the six-digit OTP (`{{ .Token }}`); never commit secrets. See [Supabase custom SMTP guidance](https://supabase.com/docs/guides/auth/auth-smtp).
- Verify redirect allowlist and the actual application callback, OTP confirmation, resend, expired/wrong code, password reset, invalid and duplicate email behavior. Confirm delivery in an external, non-team mailbox; provider logs and consented inbox evidence, not the send response, are the pass criterion.
- Enable leaked-password protection where supported and verify the reject behavior before public signup. See [password security](https://supabase.com/docs/guides/auth/password-security).
- Do not open public beta while delivery remains unverified.

## P0 — isolated backend and two-account QA

1. Provision a disposable local Supabase database or dedicated staging Supabase project with the same schema, triggers, storage buckets, grants and RLS as production. Apply repository SQL in its documented dependency order; compare schema/policies with production metadata. Do not copy production user data or use the production app environment.
2. Create two confirmed synthetic accounts with distinct `prof-qa-*` email addresses and initialized discoverable profiles. Use new fixtures with no preexisting relationship or open deletion request. Do not send test email to third parties. The script only logs in; mail delivery is a separate test.
3. In a local terminal, set the following variables by secure input or your local secret manager (never commit them, don't use service-role or secret keys):
   - `PROF_QA_DISPOSABLE=YES_WRITE_DISPOSABLE_QA`
   - `PROF_QA_URL=http://127.0.0.1:54321` (or the dedicated staging HTTPS project origin)
   - `PROF_QA_STAGING_REF` matching the dedicated staging URL for hosted QA
   - `PROF_QA_PUBLISHABLE_KEY` (publishable or legacy anon key only)
   - `PROF_QA_EMAIL_A`, `PROF_QA_PASSWORD_A`, `PROF_QA_EMAIL_B`, `PROF_QA_PASSWORD_B`
4. Run `npm ci`, then `node scripts/staging-two-user-qa.mjs`. It fails closed for missing opt-in, production project reference, unrelated URLs, privileged keys or non-fixture accounts. No signup or automatic data deletion is performed. The run writes synthetic fixtures and may stop midway; use a fresh isolated database for each run and reset only that database after inspection.
5. Record pass/fail for every step (private/public/follower Goal, Journey, Proof, storage media, DM, TEAM join, Opportunity application/outcome and deletion request). The script checks cross-user authorization and positive controls; failure is a blocker, not a reason to skip a check. It is **backend integration** only; anonymous DM denial does not prove third-authenticated-user isolation. Add a third fixture for outsider checks before public release.
6. Browser test the actual staging site in two separate profiles: sign in, blank profile and Goal optional fields, Home CTA → Goal → Journey → Proof → People, relationship changes, DM, TEAM accept, Opportunity accept/confirm, own JSON export and deletion request, reload/sign-out. Verify private URLs and media access by the wrong account/unauthed browser, then test block/unblock and third-user access. Check each flow in both Korean/English where available.
7. Mobile accessibility pass: 320px, 390px, 768px and desktop; keyboard-only modal opening, focus, Escape and dismissal; visible focus, form labels, live errors, touch target sizes, scrolling, text enlargement, navigation and no horizontal overflow. Use a real iOS/Android browser before inviting users.

CI tests the target guard, request parsing and anonymous public-route smoke against placeholder credentials. A passing CI build is not evidence of live email delivery or authenticated staging E2E.

## P0 — reviewed deletion processing

The app accepts and displays pending/processing requests only. It does not delete accounts. Do not use an auth-admin delete as a shortcut. Current live schema metadata shows:
- `teams.owner_id`, `opportunities.created_by`, `opportunity_outcomes.submitted_by` use RESTRICT; resolve ownership or record disposition first.
- `conversations.created_by` and several personal tables cascade; deleting a conversation may erase someone else's messages. Participant ID arrays are not foreign keys.
- `account_deletion_requests.user_id` cascades, so the request itself is not a durable post-deletion audit trail.
- Media/storage objects require separate review and cleanup; foreign-key catalog coverage alone is incomplete.

Use the read-only catalog inventory in `db/account-deletion-preflight.sql` to re-check dependencies before any staging implementation. No automatic destructive SQL or Auth admin deletion is part of this change.

Operator process to approve and implement in staging before beta:
- Confirm identity with recent reauthentication and explicit scope/confirmation; route to an authorized operator. Define how to cancel before processing and communicate outcomes.
- Inventory owned teams/opportunities/outcomes, records/proofs, membership, DMs and recipient data, notifications, reports, storage and other non-FK references. Decide transfer, deletion or approved minimization/retention for shared rows, including backups and any legally required retention. Do not expose other users' personal data in an export.
- Define a unique open-request invariant covering both pending and processing in a reviewed migration. Existing unique index covers pending only, so concurrent direct API submission during processing is not fully blocked by the UI/API change alone. First check for existing conflicts; test concurrent requests in staging before any production migration.
- Design an idempotent, restricted operator workflow, status transitions, audit records without unnecessary personal data, failure/retry/resume and verification. Test reversible dry run then perform actual deletion only on synthetic staging users, including shared records, storage, old sessions and subsequent logins. Obtain approval before any irreversible production processing.
- Publish accurate operator identity/contact, privacy and terms after legal review; define retention, handling timelines, backup behavior, and operator training. The current request receipt is not proof of completed deletion.

## P1 / P2

Only after P0 passes: complete mobile/accessibility review, recruit small consented organizer cohorts, and validate actual outcome conversion. No auto-outreach, public beta invitations, paid pilots or Scout expansion until readiness and explicit business decisions.
