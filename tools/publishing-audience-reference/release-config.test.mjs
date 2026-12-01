import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import audience from "./private-runtime.mjs";
import worker from "./field-note-worker.mjs";

const config = JSON.parse(
  readFileSync(new URL("./wrangler.template.json", import.meta.url), "utf8"),
);
test("release configuration uses encrypted entry point and all activation gates are closed", () => {
  assert.equal(config.main, "field-note-worker.mjs");
  assert.equal(worker.scheduled, audience.scheduled);
  assert.equal(typeof worker.fetch, "function");
  for (const env of [config, config.env.production]) {
    assert.equal(env.vars.CAPTURE_LIVE, "false");
    assert.equal(env.vars.PRIVATE_STORAGE_READY, "false");
    assert.equal(env.vars.SUPPRESSION_LIVE, "false");
    assert.equal(env.vars.FIELD_NOTE_SYNC_ENABLED, "false");
    assert.equal(env.triggers, undefined);
    assert.equal(env.workers_dev, false);
    assert.equal(env.preview_urls, false);
    assert.equal(env.d1_databases[0].binding, "DB");
    assert.ok(!Object.keys(env.vars).some((key) => /KEY|SECRET|TOKEN/.test(key)));
  }
  assert.notEqual(
    config.d1_databases[0].database_id,
    config.env.production.d1_databases[0].database_id,
  );
  assert.deepEqual(config.env.production.routes, [
    { pattern: "www.jussco.company/api/audience/*", zone_name: "jussco.company" },
  ]);
});
