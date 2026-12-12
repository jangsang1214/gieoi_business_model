// Only a fresh local Supabase CLI stack and local Mailpit. Never use hosted credentials.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {randomUUID,randomBytes} from "node:crypto";
import {setTimeout as sleep} from "node:timers/promises";
import {createClient} from "@supabase/supabase-js";

let step="target";
try {
  assert.equal(process.env.PROF_LOCAL_AUTH_QA,"YES_LOCAL_ONLY");
  const config=JSON.parse(readFileSync(process.argv[2],"utf8"));
  assert.equal(new URL(config.API_URL).origin,"http://127.0.0.1:54321");
  const key=config.PUBLISHABLE_KEY||config.ANON_KEY;
  assert.ok(typeof key==="string" && key.length>0);
  if(!key.startsWith("sb_publishable_")){
    assert.equal(JSON.parse(Buffer.from(key.split(".")[1],"base64url").toString()).role,"anon");
  }
  const make=()=>createClient("http://127.0.0.1:54321",key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const email="prof-qa-"+randomUUID()+"@example.test";
  const oldPassword="Aa9!"+randomBytes(16).toString("hex");
  const newPassword="Bb8!"+randomBytes(16).toString("hex");
  const client=make();
  async function mailCode(subject){
    for(let n=0;n<40;n++){
      const res=await fetch("http://127.0.0.1:54324/api/v1/messages",{signal:AbortSignal.timeout(5000)});
      assert.equal(res.status,200,"Mailpit list unavailable");
      const list=await res.json();
      const message=list.messages.find(m=>m.Subject===subject && m.To.some(t=>t.Address===email));
      if(message){
        const detail=await fetch("http://127.0.0.1:54324/api/v1/message/"+encodeURIComponent(message.ID),{signal:AbortSignal.timeout(5000)});
        assert.equal(detail.status,200);
        const body=await detail.json();
        const code=(body.Text||body.HTML||"").match(/PROF-OTP:\s*([0-9]{6})/);
        assert.ok(code,"six-digit token missing in local email");
        return code[1];
      }
      await sleep(500);
    }
    throw Error("local email not captured");
  }
  function ok(result,label){assert.ok(!result.error,label+" failed ("+(result.error?.code||"auth")+")");return result.data;}
  step="signup without auto-confirm";
  const signup=ok(await client.auth.signUp({email,password:oldPassword}),step);
  assert.ok(signup.user?.id); assert.equal(signup.session,null);
  const premature=await make().auth.signInWithPassword({email,password:oldPassword});
  assert.equal(premature.error?.code,"email_not_confirmed");
  console.log("PASS: signup requires actual confirmation");
  step="mail capture and OTP confirmation";
  const code=await mailCode("Prof local signup");
  const wrong=code==="000000"?"000001":"000000";
  const rejected=await client.auth.verifyOtp({email,token:wrong,type:"email"});
  assert.equal(rejected.error?.code,"otp_expired");
  const confirmed=ok(await client.auth.verifyOtp({email,token:code,type:"email"}),step);
  assert.ok(confirmed.session?.access_token && confirmed.user?.email_confirmed_at);
  const replay=await make().auth.verifyOtp({email,token:code,type:"email"});
  assert.equal(replay.error?.code,"otp_expired");
  console.log("PASS: real local email, wrong code and replay denied");
  step="password recovery";
  const recovery=make();
  ok(await recovery.auth.resetPasswordForEmail(email),step);
  const recoveryCode=await mailCode("Prof local recovery");
  const recovered=ok(await recovery.auth.verifyOtp({email,token:recoveryCode,type:"recovery"}),step);
  assert.ok(recovered.session?.access_token);
  ok(await recovery.auth.updateUser({password:newPassword}),"password update");
  ok(await recovery.auth.signOut({scope:"global"}),"recovery sign out");
  const oldLogin=await make().auth.signInWithPassword({email,password:oldPassword});
  assert.equal(oldLogin.error?.code,"invalid_credentials");
  const newLogin=ok(await make().auth.signInWithPassword({email,password:newPassword}),"new password login");
  assert.ok(newLogin.session?.access_token);
  const reused=await make().auth.verifyOtp({email,token:recoveryCode,type:"recovery"});
  assert.equal(reused.error?.code,"otp_expired");
  console.log("PASS: local recovery, old password rejected, new password accepted, recovery replay denied");
} catch(error) {
  // Assertions can contain sensitive actual values; do not print error objects.
  console.error("FAIL: local Auth QA at "+step+" ("+(error?.name||"Error")+")");
  process.exitCode=1;
}
