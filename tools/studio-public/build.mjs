import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { renderDiscovery, renderNotFound, renderPages } from "./render.mjs";

const sha = process.argv[2];
if (
  !/^[a-f0-9]{40}$/.test(sha ?? "") ||
  execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim() !== sha
) {
  throw new Error("Public Notes build must be bound to the checked-out commit");
}

const pages = renderPages();
// Do not copy any full-app assets or bundle. A fresh directory prevents leaked stale files.
const out = ".output/studio-public";
await mkdir(".output", { recursive: true });
await mkdir(out);
for (const [path, html] of pages) {
  const dir = join(out, path.slice(1));
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "index.html"), html);
}
await mkdir(join(out, "images"));
await copyFile("public/images/juss-world.jpg", join(out, "images/juss-world.jpg"));
await copyFile("public/favicon.ico", join(out, "favicon.ico"));
const original = await readFile("src/styles.css", "utf8");
const css = original.slice(original.indexOf(":root {"));
if (!css.startsWith(":root {") || /@import|@apply/.test(css))
  throw new Error("Unexpected public CSS format");
const add = await readFile(new URL("./public.css", import.meta.url), "utf8");
await writeFile(join(out, "notes.css"), css + "\n" + add);
const { sitemap, robots, llms } = renderDiscovery(pages);
for (const [file, contents] of Object.entries({
  "404.html": renderNotFound(),
  "robots.txt": robots,
  "sitemap.xml": sitemap,
  "llms.txt": llms,
  "studio-release.json":
    JSON.stringify({ service: "jussco-notes-public", source_sha: sha, mode: "public-only" }) + "\n",
  _headers: [
    "/*",
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Content-Security-Policy: default-src 'none'; img-src 'self'; style-src 'self'; script-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
    "/studio-release.json",
    "  Cache-Control: no-store",
    "",
  ].join("\n"),
}))
  await writeFile(join(out, file), contents);
console.log("Generated " + pages.size + " public pages; no runtime bundle or bindings.");
