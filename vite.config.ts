import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vitest/config";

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

// Relative base so the build works from GitHub Pages sub-paths and from a local file server.
export default defineConfig({
  base: "./",
  plugins: [cspPlugin()],
  build: {
    target: "es2022",
    sourcemap: true,
    // Three pages: the flasher, the guestbook and its moderation page.
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        guestbook: fileURLToPath(new URL("./guestbook/index.html", import.meta.url)),
        moderation: fileURLToPath(new URL("./guestbook/admin/index.html", import.meta.url)),
      },
    },
  },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.ts"],
  },
});
