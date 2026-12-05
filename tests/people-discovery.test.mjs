import test from "node:test";
import assert from "node:assert/strict";
import { rankPeopleByEvidence } from "../src/lib/people-discovery.ts";

const now = new Date("2026-12-05T12:00:00.000Z");
const viewer = {domains:["business"],goalDomains:["create"],openTo:["collaboration"]};
const profile = (id,fields={})=>({
  id,createdAt:"2026-11-20T00:00:00Z",domains:[],openTo:[],followed:false,
  goals:[],proofs:[],records:[],...fields,
});
const goal=(id,visibility="public",domain="create")=>({
  id,title:"MVP release",domain,visibility,created_at:"2026-11-27T10:00:00Z",status:"active",
});
const proof=(id,visibility="public",domain="business")=>({
  id,title:"Shipped an MVP",domain,visibility,happened_at:"2026-12-01T10:00:00Z",
});
const record=(id,visibility="public",domain="create",date="2026-12-04T10:00:00Z")=>({
  id,body:"Built and tested feature",domain,visibility,type:"journey",occurred_at:date,
});

test("ranks overlapping public Goal, Journey and Proof above unrelated volume",()=>{
  const matched=profile("matched",{
    domains:["business"],goals:[goal("g1")],proofs:[proof("p1")],records:[record("r1")],
  });
  const unrelated=profile("unrelated",{records:Array.from({length:25},(_,i)=>
    record("unrelated-"+i,"public","study"))});
  const ranked=rankPeopleByEvidence(viewer,[unrelated,matched],"ko",now);
  assert.equal(ranked[0].id,"matched");
  assert.ok(ranked[0].score>ranked[1].score);
  assert.deepEqual(ranked[0].evidence.filter(x=>x.href).map(x=>x.href),[
    "/goal/g1","/proof/p1","/record/r1"
  ]);
  assert.match(ranked[0].evidence[0].label,/MVP release/);
  assert.match(ranked[0].evidence[1].label,/Shipped an MVP/);
});

test("private, followers and team records never count as recommendation evidence",()=>{
  const candidate=profile("private-only",{
    goals:[goal("secret-goal","private")],
    proofs:[proof("secret-proof","followers")],
    records:[record("secret-record","team")],
  });
  const result=rankPeopleByEvidence(viewer,[candidate],"ko",now)[0];
  assert.equal(result.publicActivityCount,0);
  assert.deepEqual(result.evidence,[]);
  assert.equal(result.score,0);
  assert.equal(result.latestActivityAt,null);
});

test("a large volume of recent public posts cannot raise score indefinitely",()=>{
  const two=profile("a",{records:[record("r1"),record("r2")]});
  const hundred=profile("b",{records:Array.from({length:100},(_,i)=>record(String(i)))});
  const result=rankPeopleByEvidence(viewer,[two,hundred],"ko",now);
  assert.equal(result[0].score,result[1].score);
  assert.ok(result[0].evidence.every(x=>!x.label.includes("%")));
});

test("recency applies only to recent public Journey and not to an old update",()=>{
  const old=profile("old",{records:[record("r1","public","create","2025-05-01T00:00:00Z")]});
  const fresh=profile("fresh",{records:[record("r2")]});
  const ranked=rankPeopleByEvidence(viewer,[old,fresh],"en",now);
  assert.equal(ranked[0].id,"fresh");
  assert.ok(!ranked.find(x=>x.id==="old").evidence.some(x=>x.kind==="record"));
});

test("missing profile data remains discoverable without a fabricated match percentage",()=>{
  const newUser=profile("new-user");
  const result=rankPeopleByEvidence({domains:[],goalDomains:[],openTo:[]},[newUser],"en",now);
  assert.equal(result.length,1);
  assert.equal(result[0].score,0);
  assert.equal(result[0].evidence.length,0);
});

test("normalizes interest and collaboration labels without inventing skills",()=>{
  const candidate=profile("normalized",{
    domains:["BUSINESS","business"],openTo:["COLLABORATION"],
  });
  const result=rankPeopleByEvidence(viewer,[candidate],"en",now)[0];
  assert.deepEqual(result.sharedDomains,["business"]);
  assert.ok(result.evidence.some(x=>x.kind==="domain"));
  assert.ok(result.evidence.some(x=>x.kind==="open_to"));
  assert.ok(!result.evidence.some(x=>x.kind==="proof"));
});
