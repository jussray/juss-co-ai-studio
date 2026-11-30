import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { generateKeyPairSync, sign } from "node:crypto";
import { importEditorialGrant } from "./grant.mjs";

const now = 1000;
const schema = `CREATE TABLE editorial_draft_approval (
  id TEXT PRIMARY KEY, digest TEXT NOT NULL, provider TEXT NOT NULL,
  expires_at INTEGER NOT NULL, state TEXT NOT NULL, provider_id TEXT
);`;
const grant = {
  version: 1,
  issuer: "fcr",
  audience: "jussco-editorial",
  action: "editorial-draft-create",
  id: "grant-1",
  provider: "resend",
  digest: "a".repeat(64),
  issuedAt: now,
  expiresAt: now + 1000,
};
async function setup(t) {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const key = await crypto.subtle.importKey(
    "spki",
    publicKey.export({ type: "spki", format: "der" }),
    "Ed25519",
    false,
    ["verify"],
  );
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec(schema);
  const db = {
    prepare: (q) => ({
      bind: (...args) => ({
        all: async () => ({ success: true, results: sql.prepare(q).all(...args) }),
      }),
    }),
  };
  const envelope = (g = grant) => {
    const payload = Buffer.from(JSON.stringify(g)).toString("base64url");
    return {
      payload,
      signature: sign(null, Buffer.from(payload), privateKey).toString("base64url"),
    };
  };
  const submit = (e = envelope(), clock = now) =>
    importEditorialGrant({ envelope: e, key, db, now: clock });
  return { sql, submit, envelope };
}

test("signed draft grant is imported once; replay cannot restore a revoked record", async (t) => {
  const s = await setup(t);
  assert.equal(await s.submit(), "imported");
  s.sql.exec("UPDATE editorial_draft_approval SET state='revoked'");
  assert.equal(await s.submit(), "exists");
  assert.equal(s.sql.prepare("SELECT state FROM editorial_draft_approval").get().state, "revoked");
});

test("altered payload and wrong signature are rejected", async (t) => {
  const s = await setup(t);
  const original = s.envelope();
  const changed = s.envelope({ ...grant, digest: "b".repeat(64) });
  assert.equal(await s.submit({ ...changed, signature: original.signature }), "blocked");
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM editorial_draft_approval").get().n, 0);
});

test("wrong action, issuer, scope, expiry and excessive lifetime are rejected", async (t) => {
  const s = await setup(t);
  for (const change of [
    { action: "send" },
    { issuer: "other" },
    { audience: "other" },
    { expiresAt: now },
    { issuedAt: now + 1 },
    { expiresAt: now + 1800001 },
    { provider: "ghost" },
    { digest: "wrong" },
  ]) {
    assert.equal(await s.submit(s.envelope({ ...grant, ...change })), "blocked");
  }
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM editorial_draft_approval").get().n, 0);
});

test("a different signed payload with the same ID cannot alter its original record", async (t) => {
  const s = await setup(t);
  assert.equal(await s.submit(), "imported");
  assert.equal(await s.submit(s.envelope({ ...grant, digest: "b".repeat(64) })), "exists");
  assert.equal(
    s.sql.prepare("SELECT digest FROM editorial_draft_approval").get().digest,
    grant.digest,
  );
});
