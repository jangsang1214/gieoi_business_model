# People Discovery beta funnel & recommendation preferences (2026-12-05)

## User-facing update
- People tab: **Recommended / Saved / Hidden** views.
- A person may be saved, dismissed, restored, or opened. Saved and hidden are private to the current user via Supabase RLS.
- Dismissed profiles are removed from default People recommendations and from the All explore people tiles (unless restored). Saved/hidden views can recover older saved profiles beyond the current initial 96-person recommendation pool, up to the bounded 96 saved entries.
- Saving/dismissing uses the existing `recommendation_feedback` table; no new user attributes are collected.
- People Discovery shows an explanation of limited anonymous usage flow tracking and a link to Privacy & Account Data.

## Measurement (preference events are not equivalent to successful collaboration)
- **Impression**: a People recommendation card enters at least 50% of the viewport; existing `activity_events` stores `(user_id,event_type='impression',target_kind='profile',target_id,source='people_discovery')`. Attempted once per visible card per component mount. This is a client-side approximation, not verified attention; repeat visits may log repeat impressions.
- **Profile open**: the user follows an explicit `/profile/{id}?from=people` link. The existing profile-view instrumentation stores `event_type='profile_view',source='people_discovery'`; navigations from elsewhere remain `source='detail'`.
- **Follow**: count first follow within seven days of a recorded exposure using the existing `follows` rows, rather than adding potentially privacy-sensitive behavioral events.
- **Save**: existing `recommendation_feedback` and `recommendation_save` events. Dismissals are stored as state, not as a separate activity event.
- **DM/collaboration**: not measured as confirmed outcomes yet; avoid claiming a message equates to successful collaboration.

There are no new exposed analytics tables or migrations. `activity_events` and `recommendation_feedback` RLS permit only the current authenticated user to read their own rows. Analytics are best-effort and must not block use. On feedback query failure, People results fail closed, instead of redisplaying dismissed users.

## Baseline verified from production DB (2026-12-05)
Profiles 1; follows 0; activity_events 0; recommendation_feedback 0. This is NOT sufficient to estimate recommendation quality or conversion.

## Read-only operator aggregate query

Use authorized Supabase dashboard access; do not expose per-user IDs or raw messages in public dashboards. This query counts *distinct viewer-profile exposures* in the last 30 days, then looks for a corresponding action within seven days **after** the first exposure. A 7-day conversion cohort can only mature after seven days.

```sql
WITH exposed AS (
 SELECT user_id,target_id,min(created_at) AS first_exposure
 FROM public.activity_events
 WHERE source='people_discovery' AND target_kind='profile' AND event_type='impression'
   AND created_at >= now()-interval '30 days'
 GROUP BY user_id,target_id
), paths AS (
 SELECT e.user_id,e.target_id,
 EXISTS (SELECT 1 FROM public.activity_events v
  WHERE v.user_id=e.user_id AND v.target_id=e.target_id AND v.source='people_discovery'
    AND v.event_type='profile_view' AND v.created_at >= e.first_exposure
    AND v.created_at < e.first_exposure + interval '7 days') AS opened_profile,
 EXISTS (SELECT 1 FROM public.follows f
  WHERE f.follower_id=e.user_id AND f.following_id=e.target_id
    AND f.created_at >= e.first_exposure
    AND f.created_at < e.first_exposure + interval '7 days') AS followed_after
 FROM exposed e
)
SELECT count(DISTINCT user_id)::int AS exposed_users,
 count(*)::int AS exposed_user_profile_pairs,
 count(*) FILTER (WHERE opened_profile)::int AS profiles_opened_7d,
 count(*) FILTER (WHERE followed_after)::int AS followed_7d
FROM paths;
```

Verified SQL currently returns all zeros (no real activity, not failed functionality).

## Test plan
- [x] Pure helper tests: recommended excludes dismissed; saved/hidden filtered correctly; invalid view normalizes to recommended; selected IDs are bounded.
- [ ] Distinct test users: A sees B, scrolls into view, opens B profile from People and follows; ensure correct event `source`.
- [ ] Saved profile appears on Saved tab; dismiss and restore updates both People and All explore.
- [ ] Verify B's private/team records do not appear in explanations.
- [ ] B disables discovery or blocks A; B is absent even if A saved B. Confirm RLS applies to direct requests.
- [ ] Mobile iOS/Android and screen-reader keyboard focus.
- [ ] Validate conversion metrics with consent, real user traffic, and documented analytics/retention policies.
- [ ] Review follow/DM flows independently before reporting a successful match.

Note: this iteration instruments impressions and visited profiles but **does not create a new personal-information analytics data warehouse, track DM content, or auto-adjust ranking weights from sparse data**.
