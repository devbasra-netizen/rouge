// A demo used to live at this address. Cloudflare can keep deleted files in its data centres for up to
// a week, so this answers first and always says "not found". Safe to delete after 1 January 2027.

const gone = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }

export async function onRequest({ request, env }) {
  const isFile = /\.[a-z0-9]+$/i.test(new URL(request.url).pathname)
  if (request.method !== "GET" || isFile) return new Response("Not found", { status: 404, headers: gone })
  const page = await env.ASSETS.fetch(new URL("/", request.url))
  return new Response(page.body, { status: 404, headers: { ...gone, "Content-Type": "text/html; charset=utf-8" } })
}
