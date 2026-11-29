import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openAudienceProof } from "./audience.mjs";
test("durable claims and frequency reservation across connections", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "audience-proof-"));
  const path = join(dir, "proof.db");
  const a = openAudienceProof(path),
    b = openAudienceProof(path);
  t.after(() => {
    a.close();
    b.close();
    rmSync(dir, { recursive: true, force: true });
  });
  assert.equal(a.claim("a", "reader", 100), true);
  assert.equal(b.claim("a", "reader", 100), false);
  assert.equal(b.claim("b", "reader", 100), true);
  assert.equal(a.reserve("a", "reader", 0, 1), true);
  assert.equal(b.reserve("b", "reader", 0, 1), false);
  assert.equal(b.reserve("a", "reader", 0, 2), false);
});
