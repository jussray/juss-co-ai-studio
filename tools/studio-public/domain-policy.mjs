import { pathToFileURL } from "node:url";

export const publicService = "jussco-notes-public";
export const publicHost = "notes.jussco.company";

// Bootstrapping can be isolated. Once bound, only this public hostname is
// permitted; never add or repoint any DNS, domain, or route from the deploy lane.
export function publicDomain(envelope) {
  if (envelope?.success !== true || !Array.isArray(envelope.result)) {
    throw new Error("Cannot verify the Cloudflare Notes custom domains");
  }
  const attached = envelope.result.filter((entry) => entry?.service === publicService);
  if (attached.length === 0) return "";
  const [domain] = attached;
  if (
    attached.length !== 1 ||
    domain.hostname !== publicHost ||
    domain.zone_name !== "jussco.company" ||
    domain.enabled !== true ||
    domain.previews_enabled !== false
  ) {
    throw new Error("Unexpected Notes host binding; refusing deployment");
  }
  return "https://" + publicHost;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  console.log(publicDomain(JSON.parse(Buffer.concat(chunks).toString("utf8"))));
}
