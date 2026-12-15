import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildPrecache, precacheUrl, renderServiceWorker, shouldPrecache } from "../../src/offline/precache";
import { offlineAvailable } from "../../src/ui/offline";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const template = readFileSync(resolve(process.cwd(), "src/offline/sw.template.js"), "utf8");

describe("offline precache list", () => {
  it("keeps the flasher, its documentation and the verified archives", () => {
    for (const p of ["index.html", "assets/main-abc.js", "assets/esp32s3-x.js", "documentation/fr/index.html", "documentation/img/flasher-1-fr.webp", "firmware/2026-11-19/targetTinySA.zip", "manifest.webmanifest", "icons/icon-512.png"]) {
      expect(shouldPrecache(p), p).toBe(true);
    }
  });

  it("leaves out maps, online-only pages and crawler files", () => {
    for (const p of ["assets/main-abc.js.map", "guestbook/index.html", "guestbook/admin/index.html", "email/guestbook-header.png", "robots.txt", "releases.atom", "sw.js", ".well-known/x"]) {
      expect(shouldPrecache(p), p).toBe(false);
    }
  });

  it("requests index pages as their folder", () => {
    expect(precacheUrl("index.html")).toBe("./");
    expect(precacheUrl("documentation/index.html")).toBe("documentation/");
    expect(precacheUrl("documentation/fr/index.html")).toBe("documentation/fr/");
    expect(precacheUrl("assets/a.js")).toBe("assets/a.js");
  });

  it("changes version when a kept file or the worker code changes, not for an ignored file", () => {
    const files = [
      { path: "index.html", sha256: "1" },
      { path: "assets/a.js", sha256: "2" },
      { path: "assets/a.js.map", sha256: "3" },
    ];
    const base = buildPrecache(files, sha, template);
    expect(base.urls).toEqual(["assets/a.js", "./"]);
    expect(buildPrecache([...files.slice(0, 2), { path: "assets/a.js.map", sha256: "9" }], sha, template).version).toBe(base.version);
    expect(buildPrecache([files[0], { path: "assets/a.js", sha256: "9" }, files[2]], sha, template).version).not.toBe(base.version);
    expect(buildPrecache(files, sha, template + "\n").version).not.toBe(base.version);
  });
});

describe("generated service worker", () => {
  it("has each placeholder exactly once, and renders to valid JavaScript", () => {
    expect(template.split("__VERSION__").length).toBe(2);
    expect(template.split("__PRECACHE__").length).toBe(2);
    const js = renderServiceWorker(template, "0123abcd", ["./", "firmware/x.zip"]);
    expect(js).toContain('const VERSION = "0123abcd";');
    expect(js).toContain('"firmware/x.zip"');
    expect(() => new Function(js)).not.toThrow();
  });

  it("refuses a version that could break the script", () => {
    expect(() => renderServiceWorker(template, 'x"; evil()', [])).toThrow();
  });

  it("registers install, activate and fetch handlers and only serves GET requests of its own scope", () => {
    const handlers: Record<string, (e: unknown) => void> = {};
    const self = { addEventListener: (type: string, fn: (e: unknown) => void) => (handlers[type] = fn), registration: { scope: "https://x.test/" }, location: { origin: "https://x.test" } };
    new Function("self", renderServiceWorker(template, "abc", ["./"]))(self);
    expect(Object.keys(handlers).sort()).toEqual(["activate", "fetch", "install", "message"]);
    let answered = 0;
    const respondWith = () => answered++;
    handlers.fetch({ request: { method: "POST", url: "https://x.test/api/flash-count", mode: "cors" }, respondWith });
    handlers.fetch({ request: { method: "GET", url: "https://other.test/a.js", mode: "no-cors" }, respondWith });
    expect(answered).toBe(0);
  });
});

describe("offline mode availability", () => {
  const env = { production: true, protocol: "https:", secure: true, hasServiceWorker: true };
  it("is on for the deployed site", () => expect(offlineAvailable(env)).toBe(true));
  it("is off for the dev server, file:// pages, insecure pages and old browsers", () => {
    expect(offlineAvailable({ ...env, production: false })).toBe(false);
    expect(offlineAvailable({ ...env, protocol: "file:" })).toBe(false);
    expect(offlineAvailable({ ...env, secure: false })).toBe(false);
    expect(offlineAvailable({ ...env, hasServiceWorker: false })).toBe(false);
  });
});

describe("update ready check", () => {
  const run = (urls: string[]) => {
    const handlers: Record<string, (e: unknown) => void> = {};
    const self = { addEventListener: (type: string, fn: (e: unknown) => void) => (handlers[type] = fn), registration: { scope: "https://x.test/" }, location: { origin: "https://x.test" } };
    new Function("self", renderServiceWorker(template, "abc", urls))(self);
    return (url: string) => {
      const replies: unknown[] = [];
      handlers.message({ data: { type: "is-current", url }, ports: [{ postMessage: (m: unknown) => replies.push(m) }] });
      return replies;
    };
  };

  it("tells the page whether its script belongs to the stored build", () => {
    const ask = run(["./", "assets/main-NEW.js"]);
    expect(ask("https://x.test/assets/main-NEW.js")).toEqual([{ current: true }]);
    expect(ask("https://x.test/assets/main-OLD.js")).toEqual([{ current: false }]);
  });

  it("ignores other messages", () => {
    const handlers: Record<string, (e: unknown) => void> = {};
    const self = { addEventListener: (type: string, fn: (e: unknown) => void) => (handlers[type] = fn), registration: { scope: "https://x.test/" }, location: { origin: "https://x.test" } };
    new Function("self", renderServiceWorker(template, "abc", []))(self);
    const replies: unknown[] = [];
    handlers.message({ data: { type: "other" }, ports: [{ postMessage: (m: unknown) => replies.push(m) }] });
    handlers.message({ data: null, ports: [] });
    expect(replies).toEqual([]);
  });

  it("the page reads the worker's answer, and gives up on silence", async () => {
    const { askIsCurrent } = await import("../../src/ui/offline");
    const answering = { postMessage: (_m: unknown, ports: MessagePort[]) => ports[0].postMessage({ current: false }) };
    expect(await askIsCurrent(answering as never, "https://x.test/a.js")).toBe(false);
    expect(await askIsCurrent({ postMessage: () => undefined } as never, "https://x.test/a.js", 20)).toBe(null);
  });
});
