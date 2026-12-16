# Notes public edition

A separate **static-only** candidate for Juss & Co Notes. It serves the public
journal, project profiles, about page, and an outbound newsletter link. Existing
article and project URLs, public artwork and editorial source remain in use.
The full Lovable app, auth, lab, intake, AI guide, and webhook routes are unchanged
and are not in the static output. No forms, server code, database, or secrets ship.

On Node 24, from a fresh checkout:

```sh
node --test tools/studio-public/render.test.mjs
node tools/studio-public/build.mjs "$(git rev-parse HEAD)"
npx wrangler@4.169.1 deploy --config tools/studio-public/wrangler.jsonc --dry-run
```

The build refuses to overwrite an existing output directory. Use a fresh checkout
or remove only the generated `.output/studio-public` directory before rebuilding.
Only the static output goes into the asset bundle; do not upload the repo tree.

The isolated config has no runtime bindings, route, public workers.dev endpoint,
or preview URLs. Do not point notes.jussco.company at this candidate until the
protected release path and intended public-only scope are independently approved.
Verify the final exact static output with the pages, assets, discovery files,
and a genuine 404 on omitted auth, admin, lab, and API routes. Release evidence
must come from a clean committed checkout; local builds are not live proof.

## Protected origin verification

Once the source is reviewed and merged, the manually dispatched
`Notes public-only origin deployment` workflow uses the existing
`studio-production` approval gate and exact current main SHA. It uploads only
the separate public Notes Worker and verifies the noindex workers.dev origin,
release identity, public routes, and 404s. It doesn't bind any canonical domain,
access private Supabase credentials, or publish from a PR.
