/**
 * Builds a single self-contained HTML file of the OXP demo (mock data, in-memory routing)
 * for sharing as a click-through preview. Output: demo-dist/oxp-demo.html
 *   npm run demo:html
 */
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const out = resolve(root, "demo-dist");
mkdirSync(out, { recursive: true });

// 1. Tailwind CSS from the app's globals.css, scanning src/
execFileSync(resolve(root, "node_modules/.bin/tailwindcss"), ["-i", resolve(root, "src/app/globals.css"), "-o", resolve(out, "app.css"), "--minify", "--cwd", root], { stdio: "inherit" });

// 2. JS bundle with Next.js shims
await build({
  entryPoints: [resolve(here, "entry.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  jsx: "automatic",
  outfile: resolve(out, "app.js"),
  tsconfig: resolve(root, "tsconfig.json"),
  alias: {
    "next/link": resolve(here, "next-link.tsx"),
    "next/navigation": resolve(here, "next-navigation.ts"),
  },
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.NEXT_PUBLIC_API_MODE": '"mock"',
    "process.env.NEXT_PUBLIC_API_BASE_URL": '""',
    "process.env.NEXT_PUBLIC_MOCK_LATENCY_MS": '"200"',
  },
  logLevel: "warning",
});

const css = readFileSync(resolve(out, "app.css"), "utf8");
const js = readFileSync(resolve(out, "app.js"), "utf8").replace(/<\/script/gi, "<\\/script");
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OXP client demo</title>
<meta name="claude:search" content="Clickable client demo of OXP, a Kerala backwater experience booking app. Sign in as admin, vendor, traveller or affiliate to explore each role's screens with mock data: booking shikaras and kayaks, scanning tickets, payouts and referral fees. Plum and marigold mobile-first web app.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Malayalam:wght@400;600;700&family=Noto+Sans:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">
<style>:root{--font-body:"Noto Sans";--font-display-face:"Plus Jakarta Sans";--font-malayalam:"Noto Sans Malayalam"}</style>
<style>${css}</style>
</head>
<body class="min-h-screen antialiased">
<div id="root"><p style="font:16px system-ui;padding:24px;color:#5E5468">Loading OXP demo…</p></div>
<script>${js}</script>
</body>
</html>`;
writeFileSync(resolve(out, "oxp-demo.html"), html);
console.log(`demo-dist/oxp-demo.html ${(html.length / 1024).toFixed(0)} KB`);
