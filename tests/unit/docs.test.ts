import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(root, "public/documentation", p), "utf8");
const ids = (html: string) => [...html.matchAll(/<h[234] id="([\w-]+)"/g)].map((m) => m[1]);
const hrefs = (html: string) => [...html.matchAll(/href="#([\w-]+)"/g)].map((m) => m[1]);

let en = "";
let fr = "";
beforeAll(() => {
  execFileSync(process.execPath, [resolve(root, "scripts/build-docs.mjs")], { cwd: root });
  en = read("index.html");
  fr = read("fr/index.html");
});

describe("documentation pages", () => {
  it("are generated in US English and French, dark by default", () => {
    expect(en).toContain('<html lang="en-US" data-theme="dark"');
    expect(fr).toContain('<html lang="fr" data-theme="dark"');
  });

  it("use the same section anchors in both languages, so links from the flasher work in each", () => {
    expect(ids(fr)).toEqual(ids(en));
    for (const a of ["install", "troubleshooting", "recovery", "backup", "restore", "variants", "ble-on-v4", "linux-permissions", "serial-port", "ble-files", "why-ble", "privacy", "releases", "offline"]) {
      expect(ids(en), a).toContain(a);
    }
  });

  it("has no broken in-page links and no leftover template markers", () => {
    for (const html of [en, fr]) {
      const known = new Set([...html.matchAll(/id="([\w-]+)"/g)].map((m) => m[1]));
      for (const h of hrefs(html)) expect(known.has(h), `#${h}`).toBe(true);
      expect(html).not.toMatch(/\{\{catalog:|\[!(NOTE|TIP|WARNING|CAUTION|IMPORTANT)\]|:::/);
    }
  });

  it("renders the release and compatibility tables from the catalogue", () => {
    expect(en).toContain("7c030d59130c7e09107bb736eb5756b038799a1bd453173ca62c8dc5c8d18906");
    expect(fr).toContain("Validé avec ce flasheur");
    // both builds for every radio (the author's advice); BLE on the V4: a first report, not validated
    expect(en).toMatch(/ATS Mini V4<\/td>\s*<td>Validated with this flasher<\/td>\s*<td>Reported working, not yet validated<\/td>/);
    expect(en).not.toMatch(/not offered/i);
  });

  it("loads no third-party script, style or font and has no inline script", () => {
    for (const html of [en, fr]) {
      expect(html).not.toMatch(/<script(?![^>]*src="(\.\.\/|\.\/)docs\.js")/);
      expect(html).not.toMatch(/<link[^>]+href="https?:/);
      expect(html).not.toMatch(/style="/);
    }
  });

  it("puts every command block under a Windows / macOS / Linux switcher", () => {
    for (const html of [en, fr]) {
      const groups = html.split('<div class="os-group">').slice(1);
      expect(groups.length).toBeGreaterThanOrEqual(7);
      for (const g of groups) {
        const body = g.slice(0, g.indexOf('<div class="os-group">') >>> 0);
        for (const os of ["windows", "macos", "linux"]) {
          expect(body).toContain(`data-set-os="${os}"`);
          expect(body).toContain(`<div class="os-panel" data-os="${os}">`);
        }
      }
      // no command block outside a switcher
      const codeBlocks = (html.match(/<div class="code">/g) ?? []).length;
      const inPanels = (html.match(/<div class="os-panel" data-os="\w+">\s*<div class="code">/g) ?? []).length;
      expect(inPanels).toBe(codeBlocks);
      expect(html).toContain("--port $env:ATS_PORT");
    }
  });
});

