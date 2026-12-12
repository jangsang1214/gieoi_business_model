/**
 * Backend integration/RLS checks, NOT a browser E2E test.
 * Writes synthetic fixtures to a disposable local/staging database only.
 * No signups, external emails, account deletions, or privileged client.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { qaTarget } from "./qa-target.mjs";

const fixture = "prof-qa-" + randomUUID();
let step = "target validation";
function pass(label) { console.log("PASS: " + label); }
function data(result, label) {
  if (result.error) throw new Error(label + " failed (" + (result.error.code || result.error.status || "API error") + ")");
  return result.data;
}
async function row(query, label) {
  const result = data(await query, label);
  assert.ok(result, label + ": expected a row");
  return result;
}
async function denied(query, label) {
  const result = await query;
  // RLS may hide rows or explicitly reject a mutation. Network failures and
  // unrelated database failures are NOT counted as security test passes.
  if (result.error) assert.equal(result.error.code, "42501", label + ": unexpected API error");
  else assert.ok(Array.isArray(result.data) && result.data.length === 0, label + ": data exposed or mutation accepted");
}
async function visible(client, table, id, label) {
  return row(client.from(table).select("id").eq("id", id).single(), label);
}
async function hidden(client, table, id, label) {
  await denied(client.from(table).select("id").eq("id", id), label);
}
try {
  const target = qaTarget(process.env);
  const make = () => createClient(target.url, target.key, {auth:{persistSession:false, autoRefreshToken:false, detectSessionInUrl:false}});
  const [a,b,c,anon] = [make(), make(), make(), make()];
  step = "confirmed disposable account login";
  const signIn = async (client, account) => {
    const { user } = data(await client.auth.signInWithPassword(account), "sign in");
    assert.ok(user?.id && user.email_confirmed_at, "pre-confirmed fixture account required");
    assert.equal(user.email.toLowerCase(), account.email.toLowerCase());
    return user.id;
  };
  const [aid,bid,cid] = await Promise.all([signIn(a,target.accounts[0]),signIn(b,target.accounts[1]),signIn(c,target.accounts[2])]);
  assert.equal(new Set([aid,bid,cid]).size,3);
  for (const [client,id] of [[a,aid],[b,bid],[c,cid]]) {
    const p = await row(client.from("profiles").select("id,discoverable").eq("id",id).single(), "profile exists");
    assert.equal(p.discoverable,true,"prepare discoverable disposable profiles before the run");
    const requests = data(await client.from("account_deletion_requests").select("id").eq("user_id",id).in("status",["pending","processing"]), "fixture state");
    assert.equal(requests.length,0,"use fresh accounts without open deletion requests");
  }
  pass(step);

  step = "Goal, Journey, Proof owner isolation";
  const goal = await row(a.from("goals").insert({owner_id:aid, domain:"business", title:fixture, why:"", visibility:"private", status:"active"}).select("id").single(),"create private Goal");
  await visible(a,"goals",goal.id,"owner reads Goal");
  await hidden(b,"goals",goal.id,"other account cannot read Goal");
  await denied(b.from("goals").update({title:"unauthorized"}).eq("id",goal.id).select("id"),"other account cannot edit Goal");
  const record = await row(a.from("records").insert({id:randomUUID(),author_id:aid,domain:"business",type:"journey",body:fixture,visibility:"private",goal_id:goal.id,media:[]}).select("id").single(),"create private Journey");
  await hidden(b,"records",record.id,"private Journey hidden");
  const proofId = randomUUID();
  const input = {p_id:proofId,p_domain:"business",p_type:"proof",p_body:fixture,p_visibility:"private",p_goal_id:goal.id,p_team_id:null,p_media:[]};
  assert.equal(data(await a.rpc("prof_create_record",input),"atomic Proof save"),proofId);
  assert.equal(data(await a.rpc("prof_create_record",input),"same ID retry"),proofId);
  const proof = await row(a.from("proofs").select("id").eq("record_id",proofId).single(),"atomic companion Proof");
  const invalid = await a.from("records").insert({id:randomUUID(),author_id:aid,domain:"business",type:"proof",body:fixture,visibility:"private",media:[]}).select("id");
  assert.equal(invalid.error?.code,"23514","direct orphan Proof must fail");
  await denied(a.from("proofs").update({description:"not the source"}).eq("id",proof.id).select("id"),"cannot change linked Proof independently");
  await visible(a,"proofs",proof.id,"owner reads Proof");
  await hidden(b,"proofs",proof.id,"private Proof hidden");
  await denied(b.from("proof_provenance").select("proof_id").eq("proof_id",proof.id),"private provenance hidden");
  await hidden(anon,"records",record.id,"anonymous cannot read private Journey");
  pass(step);

  step = "storage private media isolation";
  const path = aid + "/" + record.id + "/" + randomUUID() + ".png";
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWZQAAAAASUVORK5CYII=","base64");
  data(await a.storage.from("record-media").upload(path,png,{contentType:"image/png",upsert:false}),"owner upload");
  data(await a.storage.from("record-media").download(path),"owner download");
  const deniedMedia = await b.storage.from("record-media").download(path);
  assert.ok(deniedMedia.error && [400,403,404].includes(Number(deniedMedia.error.status || deniedMedia.error.statusCode)), "private media must be denied (not a network/server error)");
  await row(a.from("records").update({media:[{path,type:"image/png"}]}).eq("id",record.id).select("id").single(),"attach image");
  const orphanPath = aid + "/" + record.id + "/" + randomUUID() + ".png";
  data(await a.storage.from("record-media").upload(orphanPath,png,{contentType:"image/png",upsert:false}),"unattached upload");
  await row(a.from("records").update({visibility:"public"}).eq("id",record.id).select("id").single(),"publish record");
  data(await b.storage.from("record-media").download(path),"reader downloads attached image");
  const orphanResult = await b.storage.from("record-media").download(orphanPath);
  assert.ok(orphanResult.error && [400,403,404].includes(Number(orphanResult.error.status || orphanResult.error.statusCode)),"unattached upload denied");
  await row(a.from("records").update({external_share_enabled:true}).eq("id",record.id).select("id").single(),"opt in external share");
  assert.equal(data(await anon.rpc("prof_share_excerpt",{p_id:record.id}),"public excerpt").length,1);
  await row(a.from("records").update({visibility:"private"}).eq("id",record.id).select("id").single(),"revoke share");
  assert.equal(data(await anon.rpc("prof_share_excerpt",{p_id:record.id}),"revoked excerpt").length,0);
  pass(step);

  step = "public and follower visibility";
  await row(a.from("goals").update({visibility:"public"}).eq("id",goal.id).select("id").single(),"publish Goal");
  await visible(b,"goals",goal.id,"public Goal visible");
  await row(a.from("records").update({visibility:"followers"}).eq("id",record.id).select("id").single(),"followers-only Journey");
  await hidden(b,"records",record.id,"non-follower Journey hidden");
  data(await b.from("follows").insert({follower_id:bid,following_id:aid}),"follow account");
  await visible(b,"records",record.id,"follower Journey visible");
  pass(step);

  step = "DM participant and sender isolation";
  const dm = await row(a.from("conversations").insert({kind:"dm",participant_ids:[aid,bid].sort(),created_by:aid}).select("id").single(),"create DM");
  const msg = await row(a.from("messages").insert({conversation_id:dm.id,sender_id:aid,body:fixture,message_type:"text"}).select("id").single(),"send DM");
  await visible(b,"messages",msg.id,"recipient reads DM");
  await hidden(anon,"messages",msg.id,"anonymous cannot read DM");
  await hidden(c,"messages",msg.id,"authenticated outsider cannot read DM");
  await denied(a.from("conversations").update({participant_ids:[aid,cid]}).eq("id",dm.id).select("id"),"creator cannot swap recipients");
  await visible(b,"messages",msg.id,"original recipient still reads DM");
  await hidden(c,"messages",msg.id,"outsider remains denied");
  await denied(b.from("messages").insert({conversation_id:dm.id,sender_id:aid,body:"forged",message_type:"text"}).select("id"),"recipient cannot impersonate sender");
  pass(step);

  step = "TEAM application and atomic membership";
  const team = await row(a.from("teams").insert({owner_id:aid,name:fixture,mission:fixture,domain:"business",current_stage:"QA",join_mode:"application",discoverable:false}).select("id").single(),"create TEAM");
  data(await a.from("team_members").insert({team_id:team.id,user_id:aid,role_name:"Founder",status:"active",joined_at:new Date().toISOString()}),"founder membership");
  await row(a.from("teams").update({discoverable:true}).eq("id",team.id).select("id").single(),"publish TEAM");
  await visible(b,"teams",team.id,"discover TEAM");
  data(await b.rpc("submit_team_application",{p_team_id:team.id,p_role_id:null,p_why:fixture,p_weekly_hours:2}),"submit application");
  const app = await row(b.from("team_applications").select("id,status").eq("team_id",team.id).eq("applicant_id",bid).single(),"read application");
  assert.equal(app.status,"pending");
  await denied(b.from("team_applications").update({status:"accepted"}).eq("id",app.id).select("id"),"applicant cannot accept self");
  await row(a.from("team_applications").update({status:"accepted"}).eq("id",app.id).eq("status","pending").select("id").single(),"owner accepts application");
  const member = await row(b.from("team_members").select("status").eq("team_id",team.id).eq("user_id",bid).single(),"accepted membership exists");
  assert.equal(member.status,"active");
  pass(step);

  step = "Opportunity application and outcome";
  const opp = await row(a.from("opportunities").insert({created_by:aid,organization_name:"Prof QA",title:fixture,description:fixture,kind:"project",domain:"business",status:"open",required_skills:[],desired_future_tags:[]}).select("id").single(),"create opportunity");
  const application = await row(b.from("opportunity_applications").insert({opportunity_id:opp.id,applicant_id:bid,note:fixture,status:"pending"}).select("id").single(),"apply for Opportunity");
  await denied(b.from("opportunity_applications").update({status:"accepted"}).eq("id",application.id).select("id"),"applicant cannot accept own application");
  await row(a.from("opportunity_applications").update({status:"accepted"}).eq("id",application.id).eq("status","pending").select("id").single(),"organizer accepts");
  const outcome = await row(b.from("opportunity_outcomes").insert({application_id:application.id,submitted_by:bid,title:fixture,summary:fixture + " synthetic outcome"}).select("id").single(),"submit outcome");
  await denied(b.from("opportunity_outcomes").update({status:"confirmed"}).eq("id",outcome.id).select("id"),"submitter cannot confirm own outcome");
  await row(a.from("opportunity_outcomes").update({status:"confirmed"}).eq("id",outcome.id).eq("status","pending").select("id").single(),"counterparty confirms");
  pass(step);

  step = "deletion request RLS";
  const deletion = await row(a.from("account_deletion_requests").insert({user_id:aid}).select("id,status").single(),"owner requests deletion");
  assert.equal(deletion.status,"pending");
  await hidden(b,"account_deletion_requests",deletion.id,"other user cannot read deletion request");
  await hidden(anon,"account_deletion_requests",deletion.id,"anonymous cannot read deletion request");
  await denied(b.from("account_deletion_requests").insert({user_id:aid}).select("id"),"cannot request deletion as another user");
  await denied(a.from("account_deletion_requests").update({status:"completed"}).eq("id",deletion.id).select("id"),"user cannot mark deletion completed");
  pass(step);

  console.log("PASS: backend integration suite. Fixture prefix: " + fixture);
} catch (error) {
  // Do not print API bodies, environment variables, email addresses or tokens.
  console.error("FAIL at " + step + ". " + (error instanceof Error ? error.message.replace(/https?:\/\/\S+|[^\s@]+@[^\s@]+/g,"[redacted]") : "Unknown error") );
  process.exitCode = 1;
} finally {
  console.log("Disposable fixture run: " + fixture + ". Reset the isolated QA database after inspection; no automatic account deletion.");
}
