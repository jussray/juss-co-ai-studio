export const registryUrl = "https://api.foundercontrolroom.org/mcp/registry/v0.1/servers";
export const peers = [
  { id: "org.foundercontrolroom/fcr", name: "Founder Control Room", auth: true },
  { id: "org.foundercontrolroom/chief", name: "Chief AI Machine", auth: false },
  { id: "org.foundercontrolroom/sol", name: "SolContinuity", auth: true },
  { id: "org.foundercontrolroom/promptos", name: "PromptOS", auth: true },
] as const;

type Obj = {
  [
    K in
      | "count"
      | "headers"
      | "isRequired"
      | "isSecret"
      | "metadata"
      | "name"
      | "remotes"
      | "server"
      | "servers"
      | "type"
      | "url"
      | "version"
  ]?: unknown;
};
function object(value: unknown): Obj | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Obj) : undefined;
}

export function parseRegistry(payload: unknown) {
  const root = object(payload);
  const entries = root?.servers;
  if (
    !Array.isArray(entries) ||
    entries.length !== peers.length ||
    object(root?.metadata)?.count !== peers.length
  )
    return null;
  const names = new Set<string>();
  for (const entry of entries) {
    const server = object(object(entry)?.server);
    const peer = peers.find((p) => p.id === server?.name);
    if (!peer || names.has(peer.id) || server?.version !== "1.0.0") return null;
    const remotes = server.remotes;
    if (!Array.isArray(remotes) || remotes.length !== 1) return null;
    const remote = object(remotes[0]);
    if (remote?.type !== "streamable-http") return null;
    const expected = peer.id.endsWith("/chief")
      ? "https://chief-ai.mcgill-raylene.workers.dev/mcp"
      : "https://api.foundercontrolroom.org/mcp/portfolio/" +
        (peer.id.endsWith("/fcr")
          ? "founder-control-room"
          : peer.id.endsWith("/sol")
            ? "solcontinuity"
            : "promptos");
    if (remote.url !== expected) return null;
    if (peer.auth) {
      if (!Array.isArray(remote.headers) || remote.headers.length !== 1) return null;
      const header = object(remote.headers[0]);
      if (
        header?.name !== "Authorization" ||
        header.isRequired !== true ||
        header.isSecret !== true ||
        "value" in header ||
        "default" in header
      )
        return null;
    } else if (remote.headers !== undefined) return null;
    names.add(peer.id);
  }
  // Return our own public metadata, not arbitrary upstream content or headers.
  return peers.map(({ name, auth }) => ({ name, auth }));
}

export async function readRegistry(request: typeof fetch = fetch) {
  const unavailable = {
    state: "unavailable" as const,
    observedAt: null,
    peers: [] as { name: string; auth: boolean }[],
  };
  try {
    const response = await request(registryUrl, {
      headers: { Accept: "application/json" },
      redirect: "error",
      credentials: "omit",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok || !response.body) return unavailable;
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    let raw = "";
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 32768) {
          await reader.cancel();
          return unavailable;
        }
        raw += decoder.decode(value, { stream: true });
      }
      raw += decoder.decode();
    } catch (error) {
      await reader.cancel().catch(() => undefined);
      throw error;
    } finally {
      reader.releaseLock();
    }
    const checked = parseRegistry(JSON.parse(raw));
    return checked
      ? {
          state: "metadata-observed" as const,
          observedAt: new Date().toISOString(),
          peers: checked,
        }
      : unavailable;
  } catch {
    return unavailable;
  }
}
