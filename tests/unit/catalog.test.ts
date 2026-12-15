import { describe, expect, it } from "vitest";
import {
  catalog,
  findBinaryByHash,
  latestRelease,
  latestValidatedRelease,
  releaseToOffer,
  validateCatalog,
  type Catalog,
} from "../../src/firmware/catalog";

const clone = (): Catalog => JSON.parse(JSON.stringify(catalog));

describe("catalog.json (single source of truth)", () => {
  it("is consistent", () => {
    expect(validateCatalog(catalog)).toEqual([]);
  });
  it("follows the author's advice: both builds for every radio, BLE marked untested where nobody tested it", () => {
    for (const h of catalog.hardware) expect(Object.keys(h.variants).sort()).toEqual(["ble", "no-ble"]);
    const v4 = catalog.hardware.find((h) => h.id === "ats-mini-v4")!;
    // a first report from the maintainer's V4 (2026-12-15): works, not validated yet
    expect(v4.variants.ble.status).toBe("user-reported");
    expect(v4.variants["no-ble"].status).toBe("validated");
    for (const id of ["ats-mini-v1", "ats-mini-v3"]) expect(catalog.hardware.find((h) => h.id === id)!.variants.ble.status).toBe("author-tested");
  });
  it("records the author's permission to host his files", () => {
    expect(catalog.upstream.permission?.granted).toBe("2026-12-14");
    expect(catalog.upstream.permission?.revocable).toBe(true);
  });
  it("records the verified November 2026 hashes at 0x0 and their validation states", () => {
    const noble = catalog.variants.find((v) => v.id === "no-ble")!;
    const ble = catalog.variants.find((v) => v.id === "ble")!;
    expect(latestRelease(noble)!.binary.sha256).toBe("7c030d59130c7e09107bb736eb5756b038799a1bd453173ca62c8dc5c8d18906");
    expect(latestRelease(ble)!.binary.sha256).toBe("523048234e9f77b7c70a17e0f1be704156c9a7024bf550ade066533b76db1529");
    expect(noble.flashAddress).toBe(0);
    expect(ble.flashAddress).toBe(0);
    expect(latestValidatedRelease(noble)?.validatedAt).toBe("2026-12-13");
    expect(latestValidatedRelease(ble)).toBeUndefined();
    expect(findBinaryByHash(catalog, latestRelease(ble)!.binary.sha256)?.variant.id).toBe("ble");
  });
  it("does not invent version numbers", () => {
    for (const v of catalog.variants) for (const r of v.releases) expect(r.label).not.toMatch(/^v?\d+\.\d+/);
  });
  it("catches publication-policy violations", () => {
    const c = clone();
    c.variants[1].releases[0].status = "validated";
    expect(validateCatalog(c).join()).toMatch(/needs validatedAt/);
    const d = clone();
    d.variants[1].releases[0].validatedAt = "2026-12-14";
    expect(validateCatalog(d).join()).toMatch(/non-validated/);
    const e = clone();
    e.variants[1].flashAddress = 0x10000;
    expect(validateCatalog(e).join()).toMatch(/0x0/);
    const f = clone();
    f.variants[1].releases[0].binary.sha256 = f.variants[0].releases[0].binary.sha256;
    expect(validateCatalog(f).join()).toMatch(/already used/);
    const g = clone();
    g.hardware[0].variants["ghost"] = { status: "validated", source: "" };
    expect(validateCatalog(g).join()).toMatch(/unknown variant/);
  });

  it("offers the latest validated release for download, and only the author's official URLs", () => {
    const [noble, ble] = catalog.variants;
    expect(releaseToOffer(noble)?.status).toBe("validated");
    expect(releaseToOffer(ble)?.id).toBe(latestRelease(ble)?.id);
    expect(releaseToOffer(noble)?.archive.url).toBe("http://www.hjberndt.de/dvb/targetTinySA.zip");
    expect(releaseToOffer(ble)?.archive.url).toMatch(/^https:\/\/www\.dropbox\.com\/.+dl=1$/);
  });

  it("guards the hosted mode: safe relative paths only, and every release needs one", () => {
    const c = clone();
    c.distribution = "hosted";
    for (const v of c.variants) for (const r of v.releases) delete r.archive.hostedPath;
    expect(validateCatalog(c).filter((e) => e.includes("hostedPath")).length).toBe(2);
    for (const bad of ["../secret.zip", "/etc/x.zip", "https://evil.example/x.zip", "a/../../b.zip", "x.bin"]) {
      const d = clone();
      d.variants[0].releases[0].archive.hostedPath = bad;
      expect(validateCatalog(d), bad).toContain(`no-ble/${d.variants[0].releases[0].id}: unsafe hostedPath`);
    }
    const ok = clone();
    ok.variants[0].releases[0].archive.hostedPath = "2026-11-19/targetTinySA.zip";
    expect(validateCatalog(ok)).toEqual([]);
  });

  it("in hosted mode, every hosted archive present in public/firmware/ (fetched at build time, not in Git) matches the catalogue", async () => {
    const { readFileSync, existsSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const { createHash } = await import("node:crypto");
    if (catalog.distribution !== "hosted") {
      // user-supplied: no release may point to a hosted copy
      for (const v of catalog.variants) for (const r of v.releases) expect(r.archive.hostedPath, r.id).toBeUndefined();
      return;
    }
    for (const v of catalog.variants)
      for (const r of v.releases) {
        const p = resolve(__dirname, "../../public/firmware", r.archive.hostedPath!);
        expect(r.archive.url, r.id).toMatch(/^https?:\/\//);
        if (!existsSync(p)) continue; // not fetched in this environment
        const bytes = readFileSync(p);
        expect(bytes.length).toBe(r.archive.size);
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(r.archive.sha256);
      }
  });
});

