import assert from "node:assert/strict";
import { test } from "node:test";
import { selectReviewProfilePosts } from "../src/app/ui-review/sample/profile-data.ts";

const posts=[
  {id:1,authorId:"other",kind:"Proof"},
  {id:2,authorId:"self",kind:"Journey"},
  {id:3,authorId:"self",kind:"Proof"},
  {id:4,authorId:"other",kind:"Journey"},
  {id:5,authorId:"another",kind:"Proof"},
];
test("My Life excludes all records authored by other people",()=>{
  const result=selectReviewProfilePosts(posts,"self");
  assert.deepEqual(result.records.map(p=>p.id),[2,3]);
  assert.deepEqual(result.proofs.map(p=>p.id),[3]);
});
test("a new account never inherits another person's feed or proofs",()=>{
  assert.deepEqual(selectReviewProfilePosts(posts,"new"),{records:[],proofs:[]});
});
test("new own Proof appears only in its owner's records and Proof list",()=>{
  const all=[...posts,{id:6,authorId:"self",kind:"Proof"}];
  assert.deepEqual(selectReviewProfilePosts(all,"self").proofs.map(p=>p.id),[3,6]);
  assert.deepEqual(selectReviewProfilePosts(all,"other").proofs.map(p=>p.id),[1]);
});
