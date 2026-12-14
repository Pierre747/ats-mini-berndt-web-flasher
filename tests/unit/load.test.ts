import { describe, expect, it } from "vitest";
import { catalog, type Catalog } from "../../src/firmware/catalog";
import { sha256Hex } from "../../src/firmware/image";
import { fetchHostedArchive, installBlockers, loadFirmwareFile, type SelectionState } from "../../src/firmware/load";
import { makeMergedImage, makeZip } from "../helpers/synth";

async function catalogWith(binary: Uint8Array, variantId: string): Promise<Catalog> {
  const c: Catalog = JSON.parse(JSON.stringify(catalog));
  c.variants.find((v) => v.id === variantId)!.releases[0].binary.sha256 = await sha256Hex(binary);
  return c;
}

const base = (over: Partial<SelectionState> = {}): SelectionState => ({
  hardwareId: "ats-mini-v4",
  variantId: "no-ble",
  firmware: null,
  unknownOverride: false,
  connected: true,
  ...over,
});

describe("loadFirmwareFile", () => {
  it("loads a ZIP, extracts the binary and identifies it by SHA-256", async () => {
    const bin = makeMergedImage();
    const c = await catalogWith(bin, "no-ble");
    const fw = await loadFirmwareFile(makeZip({ "targetRemoteNoBLE.bin": bin }), "targetTinySA.zip", c);
    expect(fw.fromArchive).toBe(true);
    expect(fw.known?.variant.id).toBe("no-ble");
    expect(fw.report.size).toBe(bin.length);
  });
  it("loads a bare BIN", async () => {
    const bin = makeMergedImage();
    const fw = await loadFirmwareFile(bin, "x.bin", catalog);
    expect(fw.fromArchive).toBe(false);
    expect(fw.known).toBeUndefined();
  });
});

describe("installBlockers (publication and safety rules)", () => {
  it("blocks until every step is done", () => {
    expect(installBlockers(base({ hardwareId: null, variantId: null, connected: false }), catalog)).toEqual(
      expect.arrayContaining(["no_hardware", "no_variant", "no_firmware", "not_connected"]),
    );
  });
  it("never allows the BLE build on a V4, even if its file is loaded", async () => {
    const bin = makeMergedImage();
    const c = await catalogWith(bin, "ble");
    const fw = await loadFirmwareFile(bin, "targetBLEtest.bin", c);
    expect(installBlockers(base({ variantId: "ble", firmware: fw }), c)).toContain("variant_not_allowed");
    expect(installBlockers(base({ variantId: "no-ble", firmware: fw }), c)).toEqual(expect.arrayContaining(["variant_mismatch", "variant_not_allowed"]));
    expect(installBlockers(base({ hardwareId: "ats-mini-v3", variantId: "ble", firmware: fw }), c)).toEqual([]);
  });
  it("blocks unknown binaries unless the user explicitly overrides", async () => {
    const fw = await loadFirmwareFile(makeMergedImage(), "new.bin", catalog);
    expect(installBlockers(base({ firmware: fw }), catalog)).toEqual(["unknown_binary"]);
    expect(installBlockers(base({ firmware: fw, unknownOverride: true }), catalog)).toEqual([]);
  });
});

describe("fetchHostedArchive (Architecture A, off until the author allows redistribution)", () => {
  const zip = makeZip({ "targetRemoteNoBLE.bin": makeMergedImage() });
  const hostedCatalog = async (): Promise<Catalog> => {
    const c: Catalog = JSON.parse(JSON.stringify(catalog));
    c.distribution = "hosted";
    const r = c.variants[0].releases[0];
    r.archive.hostedPath = "2026-11-19/targetTinySA.zip";
    r.archive.size = zip.length;
    r.archive.sha256 = await sha256Hex(zip);
    return c;
  };
  const ok = (bytes: Uint8Array) => async () => ({ ok: true, arrayBuffer: async () => bytes.slice().buffer });

  it("is disabled in a user-supplied catalogue and never fetches", async () => {
    let called = false;
    const fetchSpy = async () => ((called = true), { ok: true, arrayBuffer: async () => new ArrayBuffer(0) });
    const c: Catalog = JSON.parse(JSON.stringify(catalog));
    c.distribution = "user-supplied";
    await expect(fetchHostedArchive(c, c.variants[0].releases[0], fetchSpy)).rejects.toMatchObject({ code: "not_hosted" });
    expect(called).toBe(false);
  });

  it("fetches our own same-origin copy and accepts it only if size and SHA-256 match", async () => {
    const c = await hostedCatalog();
    const urls: string[] = [];
    const bytes = await fetchHostedArchive(c, c.variants[0].releases[0], async (u) => (urls.push(u), ok(zip)()));
    expect(urls).toEqual(["./firmware/2026-11-19/targetTinySA.zip"]);
    expect(bytes).toEqual(zip);
  });

  it("rejects a tampered or truncated download", async () => {
    const c = await hostedCatalog();
    const rel = c.variants[0].releases[0];
    const tampered = zip.slice();
    tampered[tampered.length - 1] ^= 0xff;
    await expect(fetchHostedArchive(c, rel, ok(tampered))).rejects.toMatchObject({ code: "hash_mismatch" });
    await expect(fetchHostedArchive(c, rel, ok(zip.slice(1)))).rejects.toMatchObject({ code: "size_mismatch" });
    await expect(fetchHostedArchive(c, rel, async () => ({ ok: false, arrayBuffer: async () => new ArrayBuffer(0) }))).rejects.toMatchObject({ code: "http_error" });
  });
});
