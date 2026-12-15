#!/usr/bin/env node
/**
 * Offline kit: turns the Vite "kit" build (dist-kit/) into ONE self-contained HTML file.
 *
 * - The script and the stylesheet are inlined; icons become data: URIs.
 * - The author's current archives (public/firmware/, fetched and verified by scripts/fetch-firmware.mjs) are
 *   embedded as base64, after checking their size and SHA-256 against the catalogue again. H. J. Berndt
 *   allowed this on 2026-12-15 (email, until revoked); the page checks them once more before any install.
 * - A strict Content-Security-Policy is added: only this exact inline script and style (by SHA-256),
 *   no network at all (connect-src 'none'), no plugins, no forms.
 *
 * Output: dist-kit/ats-mini-berndt-flasher-offline.html and its .sha256 file.
 * Usage: npm run kit   (runs `vite build --mode kit` first)
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "dist-kit");
const catalog = JSON.parse(readFileSync(join(root, "firmware", "catalog.json"), "utf8"));
export const KIT_NAME = "ats-mini-berndt-flasher-offline.html";
const SITE = "https://ats-mini-berndt-web-flasher.netlify.app/";

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const cspHash = (text) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
const dataUri = (file, type) => `data:${type};base64,${readFileSync(file).toString("base64")}`;

function fail(msg) {
  console.error(`[kit] ${msg}`);
  process.exit(1);
}

/** Archives the kit must carry: every catalogued, non-retired release with a hosted copy. */
function archives() {
  // CI build check of the Android app on pull requests: no firmware is ever downloaded there, so the kit is
  // built empty. Such a kit is never published (the release workflow builds with FETCH_FIRMWARE=required).
  if (process.env.KIT_WITHOUT_FIRMWARE === "ci-check") {
    console.warn("[kit] KIT_WITHOUT_FIRMWARE=ci-check: no firmware embedded (build check only, never publish)");
    return [];
  }
  if (catalog.distribution !== "hosted") fail("the catalogue is not in hosted mode: the kit would carry no firmware");
  const list = [];
  for (const v of catalog.variants) {
    for (const r of v.releases) {
      if (!r.archive.hostedPath || r.retiredAt) continue;
      const file = resolve(root, "public", "firmware", r.archive.hostedPath);
      if (!file.startsWith(resolve(root, "public", "firmware") + sep)) fail(`unsafe hostedPath ${r.archive.hostedPath}`);
      if (!existsSync(file)) fail(`missing ${r.archive.hostedPath}: run "npm run firmware" first`);
      const bytes = readFileSync(file);
      if (bytes.length !== r.archive.size || sha256(bytes) !== r.archive.sha256) fail(`${r.archive.hostedPath} does not match the catalogue`);
      list.push({ path: r.archive.hostedPath, bytes });
    }
  }
  if (!list.length) fail("no firmware to embed");
  return list;
}

/** Inline script text, made safe for an HTML <script> element. */
function safeScript(js) {
  if (/<!--/.test(js)) fail("the bundle contains '<!--', which cannot be inlined safely");
  return js.replace(/<\/(script)/gi, "<\\/$1");
}

function main() {
  let html = readFileSync(join(outDir, "index.html"), "utf8");
  const assets = join(outDir, "assets");
  const files = readdirSync(assets);
  const jsFile = files.find((f) => f.endsWith(".js"));
  const cssFile = files.find((f) => f.endsWith(".css"));
  if (!jsFile || !cssFile || files.filter((f) => f.endsWith(".js")).length !== 1) fail(`unexpected assets: ${files.join(", ")}`);
  const js = safeScript(readFileSync(join(assets, jsFile), "utf8"));
  const css = readFileSync(join(assets, cssFile), "utf8").replace(/<\/(style)/gi, "<\\/$1");

  const replaceOnce = (re, by, what) => {
    if (!re.test(html)) fail(`could not find ${what} in index.html`);
    html = html.replace(re, () => by);
  };
  replaceOnce(/<script type="module" crossorigin src="[^"]+"><\/script>/, "", "the module script");
  replaceOnce(/<link rel="stylesheet" crossorigin href="[^"]+">/, `<style>${css}</style>`, "the stylesheet");
  replaceOnce(/\s*<link rel="manifest"[^>]*>/, "", "the manifest link");
  replaceOnce(/\s*<link rel="apple-touch-icon"[^>]*>/, "", "the touch icon");
  replaceOnce(/\s*<link rel="alternate"[^>]*>/, "", "the feed link");
  replaceOnce(/href="\.\/favicon\.svg"/, `href="${dataUri(join(root, "public", "favicon.svg"), "image/svg+xml")}"`, "the favicon");
  replaceOnce(/src="\.\/logo\.svg"/, `src="${dataUri(join(root, "public", "logo.svg"), "image/svg+xml")}"`, "the logo");
  replaceOnce(/<a class="brand" href="\.\/">/, '<a class="brand" href="#">', "the brand link");
  html = html.replace(/href="\.\/(documentation|guestbook)\/"/g, (_, p) => `href="${SITE}${p}/"`);

  const embedded = archives()
    .map((a) => `<script type="application/octet-stream" id="fw:${a.path}">${a.bytes.toString("base64")}</script>`)
    .join("\n    ");
  // The app script goes last in <body>, after the embedded archives and the markup it uses.
  replaceOnce(/<\/body>/, `  ${embedded}\n    <script type="module">${js}</script>\n  </body>`, "</body>");

  const csp = [
    "default-src 'none'",
    `script-src ${cspHash(js)}`,
    `style-src ${cspHash(css)}`,
    "img-src data: blob:",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  replaceOnce(/<meta charset="utf-8" \/>/, `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`, "the charset meta");
  if (/(src|href)="\.\//.test(html)) fail(`relative link left: ${html.match(/(src|href)="\.\/[^"]*"/)[0]}`);

  rmSync(assets, { recursive: true, force: true });
  rmSync(join(outDir, "index.html"));
  writeFileSync(join(outDir, KIT_NAME), html);
  const digest = sha256(Buffer.from(html));
  writeFileSync(join(outDir, `${KIT_NAME}.sha256`), `${digest}  ${KIT_NAME}\n`);
  console.log(`[kit] ${KIT_NAME}: ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MB, SHA-256 ${digest}`);
}

main();
