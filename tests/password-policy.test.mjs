import test from "node:test";
import assert from "node:assert/strict";
import {validNewPassword} from "../src/lib/password-policy.ts";
test("new passwords count Unicode code points and UTF-8 bytes",()=>{
  for(const value of ["12345678","a".repeat(72),"한".repeat(24),"😀".repeat(18)]) assert.equal(validNewPassword(value),true);
  for(const value of ["","1234567","a".repeat(73),"한".repeat(25),"😀".repeat(19),"😀".repeat(4)]) assert.equal(validNewPassword(value),false);
});
