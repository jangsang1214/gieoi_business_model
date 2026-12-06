import assert from "node:assert/strict";
import test from "node:test";
import { nonNullFormText } from "../src/lib/non-null-form-text.ts";

test("blank optional input is an empty non-null string",()=>{
  assert.equal(nonNullFormText(null),"");
  assert.equal(nonNullFormText(undefined),"");
  assert.equal(nonNullFormText(""),"");
  assert.equal(nonNullFormText("   "),"");
});

test("trims present text without discarding it",()=>{
  assert.equal(nonNullFormText("  My first Goal  "),"My first Goal");
  assert.equal(nonNullFormText("Multiline\nrecord"),"Multiline\nrecord");
});

test("does not stringify unexpected form values",()=>{
  assert.equal(nonNullFormText({}),"");
  assert.equal(nonNullFormText(42),"");
});
