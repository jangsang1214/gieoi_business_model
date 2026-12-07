import assert from "node:assert/strict";
import test from "node:test";
import { getHomeProgress } from "../src/lib/home-progress.ts";

test("new visitor has one clear next step", () => {
  assert.deepEqual(getHomeProgress({ hasDomain:false,hasGoal:false,hasRecord:false,hasFollowing:false }),
    { stage:"goal",completed:0,total:4,percentage:0 });
});

test("progress advances through goal, journey and people", () => {
  const x={hasDomain:true,hasGoal:false,hasRecord:false,hasFollowing:false};
  assert.equal(getHomeProgress(x).stage,"goal");
  assert.equal(getHomeProgress({...x,hasGoal:true}).stage,"journey");
  assert.equal(getHomeProgress({...x,hasGoal:true,hasRecord:true}).stage,"people");
  assert.deepEqual(getHomeProgress({...x,hasGoal:true,hasRecord:true,hasFollowing:true}),
    {stage:"continue",completed:4,total:4,percentage:100});
});

test("missing earlier milestone is still the next step even if user follows someone",()=>{
  const p=getHomeProgress({hasDomain:false,hasGoal:true,hasRecord:true,hasFollowing:true});
  assert.equal(p.stage,"interests");
  assert.equal(p.completed,3);
  assert.equal(p.percentage,75);
});

test("no interests do not block a first journey",()=>{
 assert.equal(getHomeProgress({hasDomain:false,hasGoal:true,hasRecord:false,hasFollowing:false}).stage,"journey");
});
