import { test } from "node:test";
import assert from "node:assert/strict";
import { qaTarget, PRODUCTION_REF } from "../scripts/qa-target.mjs";
const env = {
  PROF_QA_DISPOSABLE: "YES_WRITE_DISPOSABLE_QA", PROF_QA_URL: "http://127.0.0.1:54321",
  PROF_QA_PUBLISHABLE_KEY: "sb_publishable_test", PROF_QA_EMAIL_A: "prof-qa-a@example.test",
  PROF_QA_EMAIL_B: "prof-qa-b@example.test", PROF_QA_EMAIL_C: "prof-qa-c@example.test", PROF_QA_PASSWORD_C: "dummy-c", PROF_QA_PASSWORD_A: "dummy-a", PROF_QA_PASSWORD_B: "dummy-b",
};
test("accepts exact local target and explicitly matched staging ref", () => {
  assert.equal(qaTarget(env).url, env.PROF_QA_URL);
  const ref = "abcdefghijklmnopqrst";
  assert.equal(qaTarget({...env, PROF_QA_URL: "https://"+ref+".supabase.co", PROF_QA_STAGING_REF:ref}).url, "https://"+ref+".supabase.co");
});
test("rejects production even when explicitly requested", () => {
  assert.throws(() => qaTarget({...env, PROF_QA_URL: "https://"+PRODUCTION_REF+".supabase.co", PROF_QA_STAGING_REF: PRODUCTION_REF}), /Production/);
});
test("refuses unsafe target, absent opt-in, elevated key and real-user or duplicate fixtures", () => {
  const elevated = "a."+Buffer.from(JSON.stringify({role:"service_role"})).toString("base64url")+".b";
  for (const patch of [
    {PROF_QA_DISPOSABLE:""}, {PROF_QA_URL:"https://abcdefghijklmnopqrst.supabase.co"},
    {PROF_QA_URL:"https://example.com"}, {PROF_QA_URL:"http://127.0.0.1:54322"},
    {PROF_QA_URL:"http://127.0.0.1:54321/other"}, {PROF_QA_PUBLISHABLE_KEY:elevated},
    {PROF_QA_PUBLISHABLE_KEY:"sb_secret_test"}, {PROF_QA_EMAIL_A:"someone@example.test"},
    {PROF_QA_EMAIL_B:env.PROF_QA_EMAIL_A}, {PROF_QA_EMAIL_C:env.PROF_QA_EMAIL_B}, {PROF_QA_PASSWORD_C:""},
  ]) assert.throws(() => qaTarget({...env,...patch}));
});
