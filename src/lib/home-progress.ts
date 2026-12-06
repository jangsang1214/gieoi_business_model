export type HomeProgressInput = {
  hasDomain: boolean;
  hasGoal: boolean;
  hasRecord: boolean;
  hasFollowing: boolean;
};

export type HomeStage = "interests" | "goal" | "journey" | "people" | "continue";

export type HomeProgress = {
  stage: HomeStage;
  completed: number;
  total: 4;
  percentage: number;
};

export function getHomeProgress(input: HomeProgressInput): HomeProgress {
  const completed = [input.hasDomain, input.hasGoal, input.hasRecord, input.hasFollowing].filter(Boolean).length;
  const stage: HomeStage = !input.hasDomain ? "interests"
    : !input.hasGoal ? "goal"
    : !input.hasRecord ? "journey"
    : !input.hasFollowing ? "people" : "continue";
  return { stage, completed, total: 4, percentage: completed * 25 };
}
