# Prof. People Discovery v1 — evidence-based, explainable, privacy-aware

## User experience delivered

Visit `/explore?kind=person`.

Each person card shows a profile, interests, and a maximum of three **clickable reasons** linking to actual **PUBLIC** Goal, Proof, or recent Journey/record pages. Where they exist, a shared interest or matching profile collaboration preference is also shown. Users can visit the profile and follow from the result. English and Korean interface strings are supported. All-tab Explore links to this mode.

No fake example users are seeded. No new user data is collected for recommendations.

## Algorithm (server-side)

Code: `src/lib/people-discovery.ts`, called by `src/components/people-discovery.tsx`.

1. Use an authenticated Supabase client to load up to **96 recently created discoverable profiles** excluding the viewer. This is a bounded beta candidate pool, NOT a full global index.
2. Fetch the viewer's declared interests, collaboration preferences and active Goal domains.
3. In three **batched** queries, read only the candidates' explicit `visibility='public'` Goals, Proofs and recent Records (120-day window). Supabase RLS independently hides blocked/inaccessible content. Never read followers/TEAM/private activity as matching evidence.
4. Normalize domains and preferences case-insensitively. Calculate an **internal ordering score**, based on:
   - overlapping profile domains, capped at 2 items (14 points each)
   - public candidate Goals in the viewer's profile/Goal domains, capped at 2 (18 each)
   - public candidate Proofs in viewer domains, capped at 2 (15 each)
   - public recent records in viewer domains, capped at 2 (12 each)
   - additional small, capped signals for presence of public Proof/recency (4 each)
   - overlapping explicitly declared `open_to` values (8)
   - already-following relationship (2)
5. Rank before applying 12-card pagination. Alternate `Newest` sorts by latest public activity or profile creation date.
6. Explain outcomes with **links to the underlying public Goal/Proof/Record**, never a fabricated fit percentage, fake skills verification or guaranteed collaboration outcome. Missing data doesn't exclude users or imply incompetence.

Known limitations: the 96-profile most-recent candidate pool can underrepresent older members; batched per-table row caps (192 Goals, 192 Proofs, 360 recent Records) can omit data for prolific members. This is disclosed as an early beta. For scale, replace with a secured, indexed server-side RPC (or snapshot), transparent ranking controls and cursor pagination. Do not use service-role keys in the public client.

## Safety & privacy

- The database query explicitly restricts evidence to `visibility='public'` and profile `discoverable=true`; the pure ranker separately rejects rows where `visibility !== 'public'`.
- No inference about protected attributes, demographic status, background checks or skills certification.
- Don't present user-submitted Proof as externally verified.
- Candidates blocked under the database RLS policies should not be visible.
- UI and API do not disclose raw scores; rankings are only ordering heuristics.
- No DB migrations, destructive writes or new collection of sensitive fields.

## Verification

Automated: `tests/people-discovery.test.mjs` covers public evidence and linked reasons, ranking relevance vs unrelated volume, private/follower/TEAM exclusion, activity caps, age window, sparse profiles, and case-insensitive interests. Existing TypeScript, Next build and HTTP smoke must pass before merge.

Manual two-account acceptance **not yet completed**:
- [ ] User A selects BUSINESS/CREATE; User B shares matching public Goal, Proof and Journey.
- [ ] A visits People tab; sees B with linked Goal/Proof/Record, then opens each link.
- [ ] B changes a Record to private and a Proof to TEAM; neither is presented as a recommendation reason.
- [ ] Block A/B, disable B discovery, and verify B is absent to A.
- [ ] A changes interests, then recomputes recommendations.
- [ ] Search/domain filter, sort, pagination and follow flow work on desktop, iOS Safari, Android Chrome.
- [ ] 0 candidate / missing viewer interests / partial query failure states are clear.
- [ ] Avoid overclaiming relevance until there is sufficient genuine activity and observational/consented feedback.

Metrics after beta: first profile view after People tab, first follow from People, first accepted collaboration request, real goal/proof follow-through; track only aggregated/consented measures. Do not treat profile clicks alone as successful partnerships.
