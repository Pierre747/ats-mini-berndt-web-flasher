import { describe, expect, it } from "vitest";
import { catalog, publishedReleases, releaseToOffer, validateCatalog, type Catalog, type Release } from "../../src/firmware/catalog";
import { LAST_FLASH_KEY, newVersionSince, readLastFlash, rememberFlash } from "../../src/ui/updates";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { OBTAINIUM_ADD_URL, appReleaseNote, atomFeed, releaseNote, releaseNotes } from "../../src/firmware/announce";

const clone = (): Catalog => JSON.parse(JSON.stringify(catalog));
const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
function newBuild(c: Catalog, variantId: string, id: string, status: Release["status"] = "pending_validation"): Release {
  const v = c.variants.find((x) => x.id === variantId)!;
  const r: Release = JSON.parse(JSON.stringify(v.releases[0]));
  Object.assign(r, { id, buildDate: id, detectedAt: id, status, validatedAt: status === "validated" ? id : null, label: `build ${id}` });
  r.binary.sha256 = (id.replace(/-/g, "") + "a".repeat(64)).slice(0, 64);
  r.archive.sha256 = (id.replace(/-/g, "") + "b".repeat(64)).slice(0, 64);
  r.archive.hostedPath = `${id}/x.zip`;
  v.releases.unshift(r);
  return r;
}

describe("retired releases", () => {
  it("are kept for recognition but never offered nor require a hosted copy", () => {
    const c = clone();
    const nb = c.variants.find((v) => v.id === "no-ble")!;
    newBuild(c, "no-ble", "2027-01-05");
    expect(releaseToOffer(nb)!.id).toBe("2026-11-19"); // the validated one still wins
    nb.releases[1].retiredAt = "2027-01-06";
    delete nb.releases[1].archive.hostedPath;
    expect(validateCatalog(c)).toEqual([]);
    expect(releaseToOffer(nb)!.id).toBe("2027-01-05");
  });
});

describe("published releases (GitHub Releases, Atom feed)", () => {
  it("groups both builds of the same day into one version", () => {
    const p = publishedReleases(catalog);
    expect(p).toHaveLength(1);
    expect(p[0].id).toBe("2026-11-19");
    expect(p[0].entries.map((e) => e.variant.id).sort()).toEqual(["ble", "no-ble"]);
  });
  it("never announces a build the flasher does not offer yet", () => {
    const c = clone();
    newBuild(c, "no-ble", "2027-01-05"); // pending, while 2026-11-19 is validated and still served
    expect(publishedReleases(c).map((r) => r.id)).toEqual(["2026-11-19"]);
    c.variants.find((v) => v.id === "no-ble")!.releases[1].retiredAt = "2027-01-06";
    expect(publishedReleases(c).map((r) => r.id)).toEqual(["2027-01-05", "2026-11-19"]);
    newBuild(c, "ble", "2027-02-01", "detected");
    expect(publishedReleases(c)[0].id).toBe("2027-01-05");
  });
  it("writes notes without any firmware file and a well-formed feed", () => {
    const n = releaseNote(catalog, publishedReleases(catalog)[0], "https://example.org");
    expect(n.tag).toBe("firmware-2026-11-19");
    expect(n.body).toContain("https://example.org/");
    expect(n.body).toContain("7c030d59130c7e09107bb736eb5756b038799a1bd453173ca62c8dc5c8d18906");
    expect(n.body).toContain("never attached on their own");
    expect(n.body).not.toContain(".apk");
    const c = clone();
    newBuild(c, "no-ble", "2027-01-05", "validated");
    const all = releaseNotes(c);
    expect(all.map((x) => x.tag)).toEqual(["firmware-2026-11-19", "firmware-2027-01-05"]); // newest last = Latest
    // the firmware releases carry no file; only the newest points to the app releases and their docs
    expect(all[0].body).not.toContain("Android app & offline kit");
    expect(all[1].body).not.toContain(".apk");
    expect(all[1].body).toContain("**Android app & offline kit**");
    expect(all[1].body).toContain("documentation/#android-app");
    expect(all[1].body).toContain("documentation/#offline-kit");
    // one release per build of the app: a new tag each time, which Obtainium can see
    const app = appReleaseNote(c, "0.1.0-r101", 101, "5aa543e969330000000000000000000000000000", "https://example.org");
    expect(app.tag).toBe("app-r101");
    expect(app.name).toBe("Android app & offline kit · r101");
    expect(app.body).toContain("Version `0.1.0-r101` (version code 101), built from commit `5aa543e96933`");
    expect(app.body).toContain("Firmware inside: Without Bluetooth");
    expect(app.body).toContain("`ats-mini-berndt-flasher.apk`");
    expect(app.body).toContain("documentation/fr/#android-app");
    expect(app.body).toContain("documentation/#android-app-updates");
    // one tap adds the app to Obtainium, already set up: a bare obtainium:// link (no third-party redirect page),
    // in the docs behind the official badge; GitHub strips such links, so the notes point to the docs
    expect(app.body).toContain("[Add to Obtainium in one tap](https://example.org/documentation/#android-app-updates)");
    expect(app.body).not.toContain("obtainium://");
    expect(OBTAINIUM_ADD_URL.startsWith("obtainium://app/")).toBe(true);
    const deep = decodeURIComponent(OBTAINIUM_ADD_URL.slice("obtainium://app/".length));
    const cfg = JSON.parse(deep);
    expect(cfg.id).toBe("io.github.pierre747.atsflasher");
    const extra = JSON.parse(cfg.additionalSettings);
    expect(extra.filterReleaseTitlesByRegEx).toBe("^Android app");
    expect(new RegExp(extra.apkFilterRegEx).test("ats-mini-berndt-flasher.apk")).toBe(true);
    expect(new RegExp(extra.apkFilterRegEx).test("ats-mini-berndt-flasher.apk.sha256")).toBe(false);
    expect(new RegExp(extra.filterReleaseTitlesByRegEx).test(app.name)).toBe(true);
    for (const f of ["docs/DOCUMENTATION.md", "docs/DOCUMENTATION.fr.md"]) {
      const doc = readFileSync(resolve(__dirname, "../..", f), "utf8");
      expect(doc).toContain(`<a href="${OBTAINIUM_ADD_URL}"><img src="assets/obtainium-badge.webp"`);
      expect(doc).not.toContain("apps.obtainium.imranr.dev");
    }
    expect(appReleaseNote(c, "0.1.0-r102", 102, "x").tag).not.toBe(app.tag);
    const feed = atomFeed(c, "https://example.org/");
    const doc = new DOMParser().parseFromString(feed, "application/xml");
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(doc.getElementsByTagName("entry")).toHaveLength(2);
    expect(doc.querySelector("feed > updated")!.textContent).toBe("2027-01-05T00:00:00Z");
    expect(feed).toContain('href="https://example.org/releases.atom"');
  });
});

describe("new version badge (localStorage only)", () => {
  it("remembers a verified catalogued install and stays quiet while it is current", () => {
    const s = memStore();
    const nb = catalog.variants.find((v) => v.id === "no-ble")!;
    rememberFlash({ variant: nb, release: nb.releases[0] }, s);
    expect(JSON.parse(s.m.get(LAST_FLASH_KEY)!)).toEqual({ variant: "no-ble", release: "2026-11-19", buildDate: "2026-11-19" });
    expect(newVersionSince(catalog, readLastFlash(s))).toBeNull();
  });
  it("does not remember unknown files and ignores garbage", () => {
    const s = memStore();
    rememberFlash(undefined, s);
    expect(s.m.size).toBe(0);
    s.setItem(LAST_FLASH_KEY, "{not json");
    expect(readLastFlash(s)).toBeNull();
    s.setItem(LAST_FLASH_KEY, JSON.stringify({ variant: 1 }));
    expect(readLastFlash(s)).toBeNull();
  });
  it("shows the newer build offered for the same variant only", () => {
    const c = clone();
    const nb = c.variants.find((v) => v.id === "no-ble")!;
    const last = { variant: "no-ble", release: "2026-11-19", buildDate: "2026-11-19" };
    newBuild(c, "ble", "2027-01-05", "validated");
    expect(newVersionSince(c, last)).toBeNull(); // the other variant changed
    newBuild(c, "no-ble", "2027-01-05", "validated");
    expect(newVersionSince(c, last)?.release.id).toBe("2027-01-05");
    expect(newVersionSince(c, { ...last, variant: "ble" })?.variant.id).toBe("ble");
    expect(newVersionSince(c, { variant: "gone", release: "x", buildDate: "2020-01-01" })).toBeNull();
    nb.releases[0].status = "detected";
    nb.releases[0].validatedAt = null;
    expect(newVersionSince(c, last)).toBeNull(); // the validated one is still offered
  });
});
