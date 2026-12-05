/**
 * Evidence-based People Discovery.
 *
 * The caller must read ONLY discoverable profiles and explicitly PUBLIC
 * Goals/Journey/Proof via authenticated Supabase RLS. We defensively reject
 * non-public evidence here too. Scores are internal ordering signals, never
 * presented as "compatibility percentages" or verified credentials.
 */

export type PublicGoal = {
  id: string; title: string; domain: string; created_at: string;
  visibility: string; status?: string | null;
};
export type PublicRecord = {
  id: string; body: string | null; domain: string; occurred_at: string;
  visibility: string; type?: string | null;
};
export type PublicProof = {
  id: string; title: string; domain: string; happened_at: string;
  visibility: string;
};
export type PeopleViewer = {
  domains: readonly string[];
  goalDomains: readonly string[];
  openTo: readonly string[];
};
export type PeopleCandidate = {
  id: string; createdAt: string; domains: readonly string[];
  openTo: readonly string[]; followed: boolean;
  goals: readonly PublicGoal[]; records: readonly PublicRecord[];
  proofs: readonly PublicProof[];
};
export type EvidenceReason = {
  kind: "goal" | "proof" | "record" | "domain" | "open_to" | "follow";
  label: string;
  href?: string;
};
export type RankedPerson = PeopleCandidate & {
  score: number;
  sharedDomains: string[];
  evidence: EvidenceReason[];
  publicActivityCount: number;
  latestActivityAt: string | null;
};

const norm = (values: readonly string[]) =>
  [...new Set(values.filter((v): v is string => typeof v === "string").map(v => v.toLowerCase().trim()).filter(Boolean))];
const validDate = (value: string): number => {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
};
const mostRecent = <T>(rows: readonly T[], dateOf: (row: T) => string): T | undefined =>
  [...rows].sort((a, b) => validDate(dateOf(b)) - validDate(dateOf(a)))[0];

export function rankPeopleByEvidence(
  viewer: PeopleViewer,
  candidates: readonly PeopleCandidate[],
  locale: "ko" | "en",
  now = new Date(),
): RankedPerson[] {
  const viewerDomains = new Set(norm([...viewer.domains, ...viewer.goalDomains]));
  const viewerGoalDomains = new Set(norm(viewer.goalDomains));
  const viewerOpen = new Set(norm(viewer.openTo));
  const cutoff = now.getTime() - 120 * 86_400_000;

  return candidates.map(candidate => {
    // Never use follower-only, TEAM or private records even if the caller
    // accidentally includes those rows.
    const goals = candidate.goals.filter(g => g.visibility === "public");
    const proofs = candidate.proofs.filter(p => p.visibility === "public");
    const records = candidate.records.filter(r => r.visibility === "public");
    const domains = norm(candidate.domains);
    const sharedDomains = domains.filter(d => viewerDomains.has(d));
    const sharedGoals = goals.filter(g =>
      viewerGoalDomains.has(g.domain.toLowerCase()) || viewerDomains.has(g.domain.toLowerCase()));
    const matchedProofs = proofs.filter(p => viewerDomains.has(p.domain.toLowerCase()));
    const recentRecords = records.filter(r => validDate(r.occurred_at) >= cutoff
      && validDate(r.occurred_at) <= now.getTime());
    const matchedRecentRecords = recentRecords.filter(r => viewerDomains.has(r.domain.toLowerCase()));
    const mutualOpen = norm(candidate.openTo).filter(o => viewerOpen.has(o));

    // Cap each evidence category so high-volume posters cannot dominate.
    const score = Math.min(2, sharedDomains.length) * 14
      + Math.min(2, sharedGoals.length) * 18
      + Math.min(2, matchedProofs.length) * 15
      + Math.min(2, matchedRecentRecords.length) * 12
      + Math.min(2, proofs.length) * 4
      + Math.min(2, recentRecords.length) * 4
      + (mutualOpen.length ? 8 : 0)
      + (candidate.followed ? 2 : 0);

    const evidence: EvidenceReason[] = [];
    const goal = mostRecent(sharedGoals.length ? sharedGoals : goals, x => x.created_at);
    if (goal) evidence.push({
      kind:"goal", label: (locale === "en" ? "Goal: " : "진행 Goal: ") + goal.title.slice(0,62), href: "/goal/" + goal.id,
    });
    const proof = mostRecent(matchedProofs.length ? matchedProofs : proofs, x => x.happened_at);
    if (proof) evidence.push({
      kind:"proof",
      label: (locale === "en" ? "Result: " : "성과 기록: ") + proof.title.slice(0,62),
      href:"/proof/" + proof.id,
    });
    const record = mostRecent(matchedRecentRecords.length ? matchedRecentRecords : recentRecords, x => x.occurred_at);
    if (record) evidence.push({
      kind:"record",
      label: locale === "en" ? "Recent public activity" : "최근 공개 활동",
      href:"/record/" + record.id,
    });
    if (sharedDomains.length) evidence.push({
      kind:"domain",
      label: (locale === "en" ? "Shared interest: " : "공통 관심 분야: ") + sharedDomains[0].toUpperCase(),
    });
    if (mutualOpen.length) evidence.push({
      kind:"open_to",
      label: locale === "en" ? "Shared collaboration preference" : "프로필에 등록한 협업 목적이 같아요",
    });
    if (candidate.followed) evidence.push({
      kind:"follow", label: locale === "en" ? "Already following" : "이미 팔로우 중",
    });

    const times = [
      ...goals.map(g => validDate(g.created_at)),
      ...proofs.map(p => validDate(p.happened_at)),
      ...records.map(r => validDate(r.occurred_at)),
    ];
    const latest = times.length ? Math.max(...times) : 0;
    return {
      ...candidate, score, sharedDomains,
      evidence: evidence.slice(0,3),
      publicActivityCount: goals.length + proofs.length + records.length,
      latestActivityAt: latest ? new Date(latest).toISOString() : null,
    };
  }).sort((a,b) => b.score - a.score
    || validDate(b.latestActivityAt || b.createdAt) - validDate(a.latestActivityAt || a.createdAt)
    || a.id.localeCompare(b.id));
}
