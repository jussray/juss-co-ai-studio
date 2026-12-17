export function createStagingHandler(studio, sourceSha) {
  return {
    async fetch(request, env, ctx) {
      const secret = env?.STUDIO_STAGING_ACCESS_TOKEN ?? "";
      const value = request.headers.get("X-Studio-Staging-Access") ?? "";
      let diff = value.length ^ secret.length;
      for (let i = 0; i < 64; i++) diff |= (secret.charCodeAt(i) | 0) ^ (value.charCodeAt(i) | 0);
      const noStore = { "Cache-Control": "no-store" };
      if (!/^[a-f0-9]{64}$/.test(secret) || diff !== 0) {
        return new Response("Not found", { status: 404, headers: noStore });
      }
      const url = new URL(request.url);
      if (
        url.pathname.startsWith("/api/") ||
        url.pathname === "/api" ||
        url.pathname.startsWith("/_serverFn") ||
        url.pathname.startsWith("/_server/") ||
        !["GET", "HEAD"].includes(request.method)
      ) {
        return new Response("Not found", { status: 404, headers: noStore });
      }
      if (url.pathname === "/studio-staging-release.json") {
        const header = { ...noStore, "Content-Type": "application/json" };
        const body = JSON.stringify({
          service: "jussray-juss-co-ai-studio-staging",
          source_sha: sourceSha,
        });
        return new Response(request.method === "HEAD" ? null : body, {
          headers: header,
        });
      }
      const headers = new Headers(request.headers);
      headers.delete("X-Studio-Staging-Access");
      const { STUDIO_STAGING_ACCESS_TOKEN: _stagingAccessToken, ...studioEnv } = env;
      const result = await studio.fetch(new Request(request, { headers }), studioEnv, ctx);
      const response = new Response(result.body, result);
      response.headers.set("Cache-Control", "no-store");
      response.headers.delete("Set-Cookie");
      return response;
    },
  };
}
