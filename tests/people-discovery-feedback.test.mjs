import assert from "node:assert/strict";
import test from "node:test";
import { feedbackCandidateIds, normalizePeopleView, visiblePeopleIds } from "../src/lib/people-discovery-feedback.ts";

const feedback = [
  {target_id:"a",state:"saved"},
  {target_id:"b",state:"dismissed"},
  {target_id:"d",state:"saved"},
];

test("views accept only expected values",()=>{
  assert.equal(normalizePeopleView("saved"),"saved");
  assert.equal(normalizePeopleView("hidden"),"hidden");
  assert.equal(normalizePeopleView("recommended"),"recommended");
  assert.equal(normalizePeopleView("__proto__"),"recommended");
});

test("dismissed candidates are hidden from the recommended view",()=>{
  assert.deepEqual(visiblePeopleIds(["a","b","c","d"],feedback,"recommended"),["a","c","d"]);
});

test("saved and hidden views are explicit, reversible lists",()=>{
  assert.deepEqual(visiblePeopleIds(["a","b","c","d"],feedback,"saved"),["a","d"]);
  assert.deepEqual(visiblePeopleIds(["a","b","c","d"],feedback,"hidden"),["b"]);
  assert.deepEqual(feedbackCandidateIds(feedback,"saved"),["a","d"]);
  assert.deepEqual(feedbackCandidateIds(feedback,"hidden"),["b"]);
});

test("limits candidate fetch and deduplicates feedback without leaking other views",()=>{
  const rows = [{target_id:"a",state:"saved"},{target_id:"a",state:"saved"},
    {target_id:"b",state:"dismissed"},{target_id:"c",state:"saved"}];
  assert.deepEqual(feedbackCandidateIds(rows,"saved",1),["a"]);
  assert.deepEqual(feedbackCandidateIds(rows,"recommended"),[]);
});
