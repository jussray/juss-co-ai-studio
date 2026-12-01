import { test } from "node:test";
import assert from "node:assert/strict";
import { mountFieldNote } from "./field-note-mount.mjs";

const path = "/api/field-note/sync";
const host = "https://notes.jussco.company";
function setup() {
  const calls = [];
  const audience = {
    async fetch(req, env, ctx) {
      calls.push(["audience", req, env, ctx]);
      return new Response("audience");
    },
    async scheduled(event, env, ctx) {
      calls.push(["scheduled", event, env, ctx]);
      return "scheduled";
    },
  };
  const worker = mountFieldNote(audience, async (env) => {
    calls.push(["factory", env]);
    return async (req) => {
      calls.push(["sync", req]);
      return new Response("sync", { status: 201 });
    };
  });
  return { worker, calls };
}
test("exact HTTPS Notes path reaches sync only", async () => {
  const { worker, calls } = setup(),
    req = new Request(host + path, { method: "POST" }),
    env = {},
    ctx = {};
  assert.equal((await worker.fetch(req, env, ctx)).status, 201);
  assert.deepEqual(calls, [
    ["factory", env],
    ["sync", req],
  ]);
});
test("all non-sync Notes routes fail closed instead of reaching audience", async () => {
  const { worker, calls } = setup();
  for (const suffix of [
    "/",
    "/healthz",
    "/api/field-note/sync/",
    "/newsletter",
    "/api/field-note/sync?x=1",
  ])
    assert.equal((await worker.fetch(new Request(host + suffix), {}, {})).status, 404);
  assert.equal(calls.length, 0);
});
test("wrong host, port and protocol cannot reach sync or audience via sync path", async () => {
  const { worker, calls } = setup();
  for (const base of [
    "https://www.jussco.company",
    "https://notes.jussco.company:8443",
    "http://notes.jussco.company",
    "https://other.example",
  ])
    assert.equal((await worker.fetch(new Request(base + path), {}, {})).status, 404);
  assert.equal(calls.length, 0);
});
test("audience routes and scheduling remain delegated with original arguments", async () => {
  const { worker, calls } = setup(),
    env = {},
    ctx = {},
    event = {},
    req = new Request("https://www.jussco.company/healthz");
  assert.equal(await (await worker.fetch(req, env, ctx)).text(), "audience");
  assert.equal(await worker.scheduled(event, env, ctx), "scheduled");
  assert.deepEqual(calls, [
    ["audience", req, env, ctx],
    ["scheduled", event, env, ctx],
  ]);
});
test("real runtime remains disabled without explicit release gate", async () => {
  const worker = mountFieldNote({
    fetch() {
      throw Error("unexpected delegation");
    },
  });
  const r = await worker.fetch(new Request(host + path, { method: "POST" }), {}, {});
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { state: "unavailable" });
});
test("configuration failures are redacted and fail closed", async () => {
  const worker = mountFieldNote(
    {
      fetch() {
        throw Error("unexpected delegation");
      },
    },
    async () => {
      throw Error("sensitive example");
    },
  );
  const r = await worker.fetch(new Request(host + path), {}, {});
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { state: "unavailable" });
  assert.equal(r.headers.get("cache-control"), "no-store");
});
