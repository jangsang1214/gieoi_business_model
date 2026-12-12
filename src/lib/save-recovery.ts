/** Only explicit transaction/validation failures on the FIRST attempt may unlock a draft.
 * A later error cannot prove an earlier ambiguous request did not commit. */
export function mayDiscardSaveAttempt(code: string | undefined, previouslyAmbiguous: boolean): boolean {
  return !previouslyAmbiguous && !!code && ["22023","42501","23514","23503","PGRST202"].includes(code);
}
export type GoalDraft = { owner_id: string; title: string; domain: string; why: string; visibility: string; status: string };
export function sameGoalDraft(expected: GoalDraft, received: unknown): boolean {
  if (!received || typeof received !== "object") return false;
  const row = received as Record<string,unknown>;
  return (Object.keys(expected) as (keyof GoalDraft)[]).every(key=>row[key]===expected[key]);
}
