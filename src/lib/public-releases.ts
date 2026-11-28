type Release = { id: number; title: string; tag: string; prerelease: boolean; publishedAt: string; notes: string; url: string };
const unavailable = () => ({ releases: [] as Release[], observedAt: null, error: "Public release notes are unavailable." });

async function boundedJson(response: Response): Promise<unknown> {
  if (!response.ok || !response.body) throw new Error("Unavailable response");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let raw = "";
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 131072) throw new Error("Oversized response");
      raw += decoder.decode(value, { stream: true });
    }
    return JSON.parse(raw + decoder.decode());
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
}

// Caller supplies a repository selected from the Studio's public project registry.
export async function readPublicReleases(repo: string, request: typeof fetch = fetch) {
  if (!/^[A-Za-z0-9_-]+$/.test(repo)) return unavailable();
  const path = `https://api.github.com/repos/Jussray/${repo}`;
  const options: RequestInit = { credentials: "omit", redirect: "error", headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(8000) };
  try {
    const metadata = await boundedJson(await request(path, options));
    if (!metadata || typeof metadata !== "object" || !("private" in metadata) || metadata.private !== false) return unavailable();
    const data = await boundedJson(await request(`${path}/releases?per_page=5`, options));
    if (!Array.isArray(data) || data.length > 5) return unavailable();
    const releases: Release[] = [];
    const ids = new Set<number>();
    for (const item of data) {
      if (!item || typeof item !== "object" || typeof item.draft !== "boolean") return unavailable();
      if (item.draft) continue;
      if (!Number.isSafeInteger(item.id) || item.id <= 0 || ids.has(item.id) ||
          typeof item.tag_name !== "string" || !item.tag_name.trim() || item.tag_name.length > 200 ||
          item.tag_name === "." || item.tag_name === ".." || typeof item.prerelease !== "boolean" ||
          typeof item.published_at !== "string" || !Number.isFinite(Date.parse(item.published_at)) ||
          !(item.name === null || typeof item.name === "string") || !(item.body === null || typeof item.body === "string")) return unavailable();
      ids.add(item.id);
      releases.push({ id: item.id, title: (item.name || item.tag_name).slice(0, 160), tag: item.tag_name,
        prerelease: item.prerelease, publishedAt: new Date(item.published_at).toISOString(),
        notes: (item.body ?? "").slice(0, 400), url: `https://github.com/Jussray/${repo}/releases/tag/${encodeURIComponent(item.tag_name)}` });
    }
    return { releases, observedAt: new Date().toISOString(), error: null };
  } catch {
    return unavailable();
  }
}
