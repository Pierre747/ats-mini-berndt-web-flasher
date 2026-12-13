import { describe, expect, it } from "vitest";
import { catalog, type Catalog } from "../../src/firmware/catalog";
import { sha256Hex } from "../../src/firmware/image";
import { installBlockers, loadFirmwareFile, type SelectionState } from "../../src/firmware/load";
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
