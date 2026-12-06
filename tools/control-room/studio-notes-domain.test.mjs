import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

const filter = fileURLToPath(
  new URL("../studio-deploy/notes-domain-mode.jq", import.meta.url),
);
const notes = {
  hostname: "notes.jussco.company",
  service: "jussray-juss-co-ai-studio",
};

for (const [name, input, expected] of [
  ["no binding", { success: true, result: [] }, "preview-only"],
  ["exact binding", { success: true, result: [notes] }, "attached"],
  ["failed provider read", { success: false, result: [] }, null],
  ["malformed result", { success: true, result: null }, null],
  [
    "wrong hostname",
    { success: true, result: [{ ...notes, hostname: "other.example" }] },
    null,
  ],
  [
    "other worker",
    { success: true, result: [{ ...notes, service: "other" }] },
    null,
  ],
  ["ambiguous bindings", { success: true, result: [notes, notes] }, null],
]) {
  test("Notes route: " + name, () => {
    const result = spawnSync("jq", ["-er", "-f", filter], {
      input: JSON.stringify(input),
      encoding: "utf8",
    });
    assert.ifError(result.error);
    if (expected === null) {
      assert.notEqual(result.status, 0);
      assert.equal(result.stdout, "");
    } else {
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout.trim(), expected);
    }
  });
}
