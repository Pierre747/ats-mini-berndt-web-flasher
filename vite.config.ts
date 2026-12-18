import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vitest/config";
import { buildPrecache, renderServiceWorker } from "./src/offline/precache.ts";

// Strict Content-Security-Policy for the production build only (the dev server needs websockets for HMR).
// No third-party origins: everything, including icons and fonts, is bundled.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

function cspPlugin(): Plugin {
  return {
    name: "inject-csp",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace("<meta charset=\"utf-8\" />", `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
    },
  };
}

// Offline mode: once dist/ is complete (pages, documentation, verified archives), writes dist/sw.js
// with the list of files to keep. See src/offline/.
function offlinePlugin(): Plugin {
  let outDir = "dist";
  return {
    name: "offline-service-worker",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
      const walk = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
      const files = walk(outDir).map((abs) => ({ path: relative(outDir, abs).split(sep).join("/"), sha256: sha256(readFileSync(abs)) }));
      const template = readFileSync(fileURLToPath(new URL("./src/offline/sw.template.js", import.meta.url)), "utf8");
      const { version, urls } = buildPrecache(files, sha256, template);
      writeFileSync(join(outDir, "sw.js"), renderServiceWorker(template, version, urls));
      console.log(`[offline] sw.js ${version}: ${urls.length} files kept for offline use`);
    },
  };
}

// Relative base so the build works from GitHub Pages sub-paths and from a local file server.
export default defineConfig(({ mode }) =>
  mode === "kit"
    ? {
        // Offline kit (scripts/build-kit.mjs): one page, one script with every chunk inlined, no public/ copy.
        // The CSP and the embedded archives are added by the script once everything is inlined.
        base: "./",
        publicDir: false,
        build: {
          target: "es2022",
          outDir: "dist-kit",
          emptyOutDir: true,
          sourcemap: false,
          cssCodeSplit: false,
          assetsInlineLimit: Number.MAX_SAFE_INTEGER,
          modulePreload: false,
          rollupOptions: {
            input: fileURLToPath(new URL("./index.html", import.meta.url)),
            output: { inlineDynamicImports: true },
          },
        },
      }
    : {
        base: "./",
        plugins: [cspPlugin(), offlinePlugin()],
        build: {
          target: "es2022",
          sourcemap: true,
          // Four pages: the flasher, the guestbook, its moderation page and the unlisted install-counter page.
          rollupOptions: {
            input: {
              main: fileURLToPath(new URL("./index.html", import.meta.url)),
              guestbook: fileURLToPath(new URL("./guestbook/index.html", import.meta.url)),
              moderation: fileURLToPath(new URL("./guestbook/admin/index.html", import.meta.url)),
              stats: fileURLToPath(new URL("./documentation/stats/index.html", import.meta.url)),
            },
          },
        },
        test: {
          environment: "jsdom",
          include: ["tests/**/*.test.ts"],
        },
      },
);
