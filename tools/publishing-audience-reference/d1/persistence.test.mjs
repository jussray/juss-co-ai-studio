import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { D1Persistence, SCHEMA, RESERVE } from "./persistence.mjs";
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "juss-d1-"));
  const path = join(dir, "data.db");
  const a = new DatabaseSync(path),
    b = new DatabaseSync(path);
  a.exec(SCHEMA);
  t.after(() => {
    a.close();
    b.close();
    rmSync(dir, { recursive: true, force: true });
  });
  // node:sqlite requires numbered bindings as named parameters; adapt to D1 positional binding.
  const adapt = (db) => ({
    prepare: (sql) => ({
      bind: (...args) => ({
        run: async () => {
          let stmt = db.prepare(sql);
          let changes = stmt.run(
            Object.fromEntries(args.map((v, i) => ["?" + (i + 1), v])),
          ).changes;
          return { success: true, meta: { changes: Number(changes) } };
        },
      }),
    }),
  });
  return [new D1Persistence(adapt(a)), new D1Persistence(adapt(b)), a];
}
test("duplicate claims and cross-connection frequency reservations", async (t) => {
  const [a, b] = setup(t);
  assert.equal(await a.claimDelivery("a", "s"), true);
  assert.equal(await b.claimDelivery("a", "s"), false);
  assert.equal(await b.claimDelivery("b", "s"), true);
  assert.deepEqual(
    await Promise.all([
      a.reserveFrequency("a", "s", 100, 50, 1),
      b.reserveFrequency("b", "s", 100, 50, 1),
    ]),
    [true, false],
  );
});
test("expired approvals cannot be claimed; valid approvals claimed once", async (t) => {
  const [a, b, db] = setup(t);
  db.exec("INSERT INTO publishing_approval(id,expires_at) VALUES ('old',100),('fresh',200)");
  assert.equal(await a.claimApproval("old", 100), false);
  assert.equal(await a.claimApproval("fresh", 100), true);
  assert.equal(await b.claimApproval("fresh", 100), false);
});
test("unresolved sends remain reserved outside frequency window", async (t) => {
  const [a, b, db] = setup(t);
  await a.claimDelivery("a", "s");
  await a.reserveFrequency("a", "s", 100, 50, 1);
  db.exec("UPDATE audience_delivery SET state='needs_review'");
  await b.claimDelivery("b", "s");
  assert.equal(await b.reserveFrequency("b", "s", 1000, 50, 1), false);
});

test("REST-style string numeric bindings cannot bypass cap", (t) => {
  const [a, b, db] = setup(t);
  db.exec("INSERT INTO audience_delivery(campaign,subscriber) VALUES ('a','rest'),('b','rest')");
  const reserve = db.prepare(RESERVE);
  const args = (campaign) => ({ "?1": "100", "?2": campaign, "?3": "rest", "?4": "50", "?5": "1" });
  assert.equal(Number(reserve.run(args("a")).changes), 1);
  assert.equal(Number(reserve.run(args("b")).changes), 0);
});
