/**
 * Optional checks against the real upstream archives. They run only when the
 * archives are present in firmware-local/ (ignored by Git, never committed).
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { catalog } from "../../src/firmware/catalog";
import { loadFirmwareFile } from "../../src/firmware/load";

const cases = [
  { file: "targetTinySA.zip", variant: "no-ble", binary: "targetRemoteNoBLE.bin" },
  { file: "targetBLEtest.zip", variant: "ble", binary: "targetBLEtest.bin" },
];

describe.each(cases)("upstream archive $file", ({ file, variant, binary }) => {
  const path = resolve(__dirname, "../../firmware-local", file);
  it.skipIf(!existsSync(path))("is recognised, structurally valid and meant for 0x0", async () => {
    const fw = await loadFirmwareFile(new Uint8Array(readFileSync(path)), file, catalog);
    const release = catalog.variants.find((v) => v.id === variant)!.releases[0];
    expect(fw.binaryName).toBe(binary);
    expect(fw.archiveSha256).toBe(release.archive.sha256);
    expect(fw.report.sha256).toBe(release.binary.sha256);
    expect(fw.report.size).toBe(release.binary.size);
    expect(fw.known?.variant.id).toBe(variant);
    expect(fw.report.bootloader.chipId).toBe(9);
    expect(fw.report.bootloader.flashSize).toBe("4MB");
    expect(fw.report.overwritesNvs).toBe(true);
    expect(fw.report.untouchedPartitions).toContain("ffat");
    expect(fw.notes["SUCCESS.txt"]).toContain("nov 26 TinySA support");
  });
});
