// Forwards visiblemath.org/live/* to the "visiblemath-live" Worker (Service binding LIVE).
// Set it once in Cloudflare: Pages project → Settings → Bindings → Service binding, name LIVE.
export async function onRequest({ request, env }) {
  if (!env.LIVE) return new Response(JSON.stringify({ error: 'offline' }), { status: 503, headers: { 'content-type': 'application/json' } });
  return env.LIVE.fetch(request);
}
