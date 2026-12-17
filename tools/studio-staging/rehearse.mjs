import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const migrationRoot = resolve(process.argv[2] ?? "drizzle/migrations");
const journal = JSON.parse(await readFile(resolve(migrationRoot, "meta/_journal.json"), "utf8"));
assert.equal(journal.dialect, "postgresql");
const names = journal.entries.map((entry, idx) => {
  assert.equal(entry.idx, idx);
  assert.match(entry.tag, /^\d{4}_[a-z0-9_]+$/);
  return entry.tag + ".sql";
});
assert.ok(names.length > 0);
assert.deepEqual(
  [...names].sort(),
  (await readdir(migrationRoot)).filter((f) => f.endsWith(".sql")).sort(),
);

const db = new PGlite(); // Explicitly in-memory: no external connection or destination credential.
let assertions = 0;
const check = async (name, fn) => {
  await fn();
  assertions++;
  console.log("PASS " + name);
};
const A = "10000000-0000-4000-8000-000000000001";
const B = "10000000-0000-4000-8000-000000000002";
const I = "10000000-0000-4000-8000-000000000003";
const query = (sql, params = []) => db.query(sql, params);

try {
  // Minimal local stand-in for Supabase roles/auth.uid(), not a GoTrue or PostgREST emulator.
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb NOT NULL);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
  `);
  for (const name of names) await db.exec(await readFile(resolve(migrationRoot, name), "utf8"));

  await query(
    "INSERT INTO auth.users VALUES ($1, 'alpha@example.invalid', '{\"full_name\":\"Alpha\"}'), ($2, 'beta@example.invalid', '{}')",
    [A, B],
  );
  await query(
    "INSERT INTO public.webhook_deliveries (delivery_id,event) VALUES ('staging-delivery','push')",
  );
  await query(
    "INSERT INTO public.editorial_audit (delivery_id,repo,decision) VALUES ('staging-delivery','example/rehearsal','withheld')",
  );
  await check("profile trigger creates one profile per synthetic user", async () => {
    assert.deepEqual((await query("SELECT display_name FROM public.profiles ORDER BY id")).rows, [
      { display_name: "Alpha" },
      { display_name: "beta" },
    ]);
  });

  for (const role of ["anon", "authenticated"]) {
    await db.exec("SET ROLE " + role);
    await query("SELECT set_config('request.jwt.claim.sub',$1,false)", [role === "anon" ? "" : A]);
    await check(role + " cannot read private editorial rows", async () => {
      await assert.rejects(
        query("SELECT * FROM public.editorial_audit"),
        (e) => e.code === "42501",
      );
      for (const table of ["editorial_settings", "webhook_deliveries"]) {
        assert.equal((await query("SELECT * FROM public." + table)).rows.length, 0);
      }
    });
    await check(role + " cannot invoke duplicate-delivery RPC", async () => {
      await assert.rejects(
        query("SELECT public.record_duplicate_delivery('staging-delivery')"),
        (e) => e.code === "42501",
      );
    });
  }

  await check("authenticated user can read and update only their own profile", async () => {
    assert.deepEqual((await query("SELECT id FROM public.profiles")).rows, [{ id: A }]);
    assert.equal(
      (await query("UPDATE public.profiles SET display_name='Hidden' WHERE id=$1", [B]))
        .affectedRows,
      0,
    );
    assert.equal(
      (await query("UPDATE public.profiles SET display_name='Updated' WHERE id=$1", [A]))
        .affectedRows,
      1,
    );
  });

  await db.exec("RESET ROLE; SET ROLE anon;");
  await check("anon intake is consented and insert-only", async () => {
    const intake =
      "INSERT INTO public.client_inquiries (id,name,email,role,brief,budget,timeline,consent) VALUES ($1,'Synthetic founder','intake@example.invalid','founder','Synthetic staging inquiry for tests','exploring','exploring',$2)";
    await assert.rejects(
      query(intake, [I, false]),
      (e) => e.code === "42501" || e.code === "23514",
    );
    assert.equal((await query(intake, [I, true])).affectedRows, 1);
    assert.equal((await query("SELECT * FROM public.client_inquiries")).rows.length, 0);
  });

  await db.exec("RESET ROLE; SET ROLE service_role;");
  await check("server role can see audit, intake and settings", async () => {
    for (const table of ["editorial_audit", "editorial_settings", "client_inquiries"]) {
      assert.equal((await query("SELECT * FROM public." + table)).rows.length, 1);
    }
  });
  await check(
    "server duplicate delivery and audit constraints preserve a single record",
    async () => {
      await assert.rejects(
        query(
          "INSERT INTO public.webhook_deliveries (delivery_id,event) VALUES ('staging-delivery','push')",
        ),
        (e) => e.code === "23505",
      );
      await assert.rejects(
        query(
          "INSERT INTO public.editorial_audit (delivery_id,repo,decision) VALUES ('staging-delivery','example/rehearsal','withheld')",
        ),
        (e) => e.code === "23505",
      );
      await query("SELECT public.record_duplicate_delivery('staging-delivery')");
      assert.deepEqual(
        (await query("SELECT duplicate_count FROM public.webhook_deliveries")).rows,
        [{ duplicate_count: 1 }],
      );
    },
  );

  console.log(
    JSON.stringify({
      scope: "local-postgres-synthetic",
      migrations: names.length,
      assertions,
      skipped: 0,
    }),
  );
} finally {
  await db.close();
}
