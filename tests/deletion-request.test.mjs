import { test } from "node:test";
import assert from "node:assert/strict";
import { isOpenDeletionStatus, readDeletionConfirmation } from "../src/lib/deletion-request.ts";

const req = (body, headers = {}) => new Request("https://example.test/api/account/deletion-request", {
  method: "POST", headers, body,
});
test("pending and processing are both open; completed and rejected are not", () => {
  for (const status of ["pending", "processing"]) assert.equal(isOpenDeletionStatus(status), true);
  for (const status of ["completed", "rejected", null, "unknown", undefined]) assert.equal(isOpenDeletionStatus(status), false);
});
test("requires exact confirmation and valid object JSON", async () => {
  assert.deepEqual(await readDeletionConfirmation(req('{"confirmation":"REQUEST_DELETION"}')), { ok: true });
  for (const body of ["null", "[]", "{}", "{", '"REQUEST_DELETION"', '{"confirmation":true}']) {
    const result = await readDeletionConfirmation(req(body));
    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
  }
});
test("limits actual bytes even if Content-Length is missing or understated", async () => {
  const body = JSON.stringify({ confirmation: "REQUEST_DELETION", padding: "가".repeat(400) });
  for (const headers of [{}, { "content-length": "10" }]) {
    assert.equal((await readDeletionConfirmation(req(body, headers))).status, 413);
  }
});
test("rejects oversized reported length before reading", async () => {
  assert.equal((await readDeletionConfirmation(req("{}", { "content-length": "1025" }))).status, 413);
});
