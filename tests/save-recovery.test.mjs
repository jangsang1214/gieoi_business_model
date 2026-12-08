import assert from "node:assert/strict";
import test from "node:test";
import {mayDiscardSaveAttempt,sameGoalDraft} from "../src/lib/save-recovery.ts";
test("only a known first rejection permits discard",()=>{
 for(const code of ["22023","42501","23514","23503","PGRST202"]) {
  assert.equal(mayDiscardSaveAttempt(code,false),true);
  assert.equal(mayDiscardSaveAttempt(code,true),false);
 }
 for(const code of [undefined,"23505","500","PGRST000"]) assert.equal(mayDiscardSaveAttempt(code,false),false);
});
test("reconciliation matches exact owner, payload and scope",()=>{
 const draft={owner_id:"A",title:"first",domain:"study",why:"",visibility:"private",status:"active"};
 assert.equal(sameGoalDraft(draft,{...draft,id:"one"}),true);
 for(const patch of [{owner_id:"B"},{title:"changed"},{visibility:"public"},{status:"completed"},{why:"different"}])
 assert.equal(sameGoalDraft(draft,{...draft,...patch}),false);
 assert.equal(sameGoalDraft(draft,null),false);
});
