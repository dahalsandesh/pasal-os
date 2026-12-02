/**
 * Lightweight Cloudflare Worker companion handling 10-minute Cron pings
 * to keep Render free-tier API awake while serving static frontend assets cleanly.
 */
const worker = {
  async fetch(request, env) {
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("Not Found", { status: 404 });
  },

  async scheduled(_controller, env, ctx) {
    const target = env.RENDER_HEALTH_URL || "https://pasal-os.onrender.com/health";
    ctx.waitUntil(fetch(target, { method: "GET" }).catch(() => null));
  },
};

export default worker;
