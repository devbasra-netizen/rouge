// /admin/optiver: Dev's Optiver prep (Optibook study guide plus the online assessment guides and timed practice)
// (protected by functions/admin/_middleware.js).
// The page itself lives in study/optiver.html; scripts/build-study.mjs bundles it into _lib/optiver-page.js.

import { OPTIVER_HTML } from "../_lib/optiver-page.js"

export async function onRequestGet() {
  const nonce = crypto.randomUUID().replace(/-/g, "")
  const body = OPTIVER_HTML.replace(/<script>/g, `<script nonce="${nonce}">`)
  const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Optiver">
<meta name="theme-color" content="#1d3155">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
</head>
<body>
${body}
</body>
</html>`
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": [
        "default-src 'none'",
        `script-src 'nonce-${nonce}'`,
        "style-src 'unsafe-inline' https://fonts.googleapis.com",
        "font-src https://fonts.gstatic.com",
        "img-src 'self' data:",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join("; "),
    },
  })
}
