/** People Discovery preferences are private per-viewer recommendation_feedback rows. */
export type PeopleView = "recommended" | "saved" | "hidden";
export type PeopleFeedback = { target_id: string; state: "saved" | "dismissed" };

export function normalizePeopleView(value: unknown): PeopleView {
  return value === "saved" || value === "hidden" ? value : "recommended";
}

export function visiblePeopleIds(
  candidateIds: readonly string[],
  feedback: readonly PeopleFeedback[],
  view: PeopleView,
): string[] {
  const states = new Map(feedback.map(item => [item.target_id, item.state]));
  return candidateIds.filter(id => {
    const state = states.get(id);
    if (view === "saved") return state === "saved";
    if (view === "hidden") return state === "dismissed";
    return state !== "dismissed";
  });
}

/** Saved/hidden views fetch specifically selected profiles, including older accounts. */
export function feedbackCandidateIds(
  feedback: readonly PeopleFeedback[],
  view: PeopleView,
  max = 96,
): string[] {
  if (view === "recommended") return [];
  const target = view === "saved" ? "saved" : "dismissed";
  return [...new Set(feedback.filter(item => item.state === target).map(item => item.target_id))]
    .slice(0,max);
}
