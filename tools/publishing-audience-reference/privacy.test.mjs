import { test } from "node:test";
import assert from "node:assert/strict";
import { createSubscriberPrivacy } from "./privacy.mjs";

const keys = { identityKey: "11".repeat(32), encryptionKey: "22".repeat(32) };
const email = "reader@example.test";

test("normalized identity is stable, keyed and distinct from the email", async () => {
  const p = createSubscriberPrivacy(keys);
  const first = await p.identity(email);
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.equal(await p.identity(" Reader@Example.Test "), first);
  assert.notEqual(await p.identity("other@example.test"), first);
  assert.notEqual(
    await createSubscriberPrivacy({ ...keys, identityKey: "33".repeat(32) }).identity(email),
    first,
  );
});

test("randomized authenticated ciphertext round trips without storing the address", async () => {
  const p = createSubscriberPrivacy(keys);
  const a = await p.seal(email);
  const b = await p.seal(email);
  assert.equal(a.id, b.id);
  assert.notEqual(a.ciphertext, b.ciphertext);
  assert.ok(!JSON.stringify(a).includes(email));
  assert.equal(await p.open(a), email);
  assert.equal(await p.open(b), email);
});

test("wrong identity, key and tampered ciphertext cannot decrypt", async () => {
  const p = createSubscriberPrivacy(keys);
  const a = await p.seal(email);
  const other = await p.seal("other@example.test");
  await assert.rejects(p.open({ ...a, id: other.id }));
  await assert.rejects(
    p.open({ ...a, ciphertext: a.ciphertext.replace(/.$/, (c) => (c === "a" ? "b" : "a")) }),
  );
  await assert.rejects(
    createSubscriberPrivacy({ ...keys, encryptionKey: "44".repeat(32) }).open(a),
  );
  await assert.rejects(createSubscriberPrivacy({ ...keys, identityKey: "33".repeat(32) }).open(a));
});

test("reject missing, malformed or reused keys and invalid addresses", async () => {
  for (const invalid of [
    {},
    { ...keys, encryptionKey: "bad" },
    { ...keys, encryptionKey: keys.identityKey },
  ]) {
    assert.throws(() => createSubscriberPrivacy(invalid));
  }
  const p = createSubscriberPrivacy(keys);
  await assert.rejects(p.seal("not an address"));
  await assert.rejects(p.open({ id: "a".repeat(64), ciphertext: "broken" }));
});
