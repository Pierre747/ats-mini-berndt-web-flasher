import { describe, expect, it } from "vitest";
import { analyseMergedImage, ImageError, parseEspImage, parsePartitionTable } from "../../src/firmware/image";
import { DEFAULT_PARTITIONS, filled, makeEspImage, makeMergedImage, makePartitionTable } from "../helpers/synth";

async function expectCode(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toBeInstanceOf(ImageError);
  await expect(p).rejects.toMatchObject({ code });
}

describe("parseEspImage", () => {
  it("validates checksum and appended SHA-256", async () => {
    const img = makeEspImage({ segments: [{ addr: 0x3fce0000, data: filled(100, 7) }] });
    const info = await parseEspImage(img, 0);
    expect(info.chipId).toBe(9);
    expect(info.flashSize).toBe("4MB");
    expect(info.flashMode).toBe("DIO");
    expect(info.flashFreq).toBe("80m");
    expect(info.checksumValid).toBe(true);
    expect(info.hashValid).toBe(true);
    expect(info.length).toBe(img.length);
  });
  it("detects a corrupted checksum", async () => {
    const img = makeEspImage({ segments: [{ addr: 0, data: filled(64, 1) }], corruptChecksum: true });
    expect((await parseEspImage(img, 0)).checksumValid).toBe(false);
  });
  it("detects a corrupted digest", async () => {
    const img = makeEspImage({ segments: [{ addr: 0, data: filled(64, 1) }], corruptHash: true });
    expect((await parseEspImage(img, 0)).hashValid).toBe(false);
  });
  it("rejects data without the ESP magic byte", async () => {
    await expectCode(parseEspImage(filled(64, 0), 0), "not_esp_image");
  });
});

describe("parsePartitionTable", () => {
  it("reads entries and verifies the MD5", () => {
    const buf = filled(0x9000);
    buf.set(makePartitionTable(), 0x8000);
    const pt = parsePartitionTable(buf);
    expect(pt.entries.map((e) => e.label)).toEqual(DEFAULT_PARTITIONS.map((p) => p.label));
    expect(pt.md5Present && pt.md5Valid).toBe(true);
  });
  it("detects a wrong MD5", () => {
    const buf = filled(0x9000);
    buf.set(makePartitionTable(undefined, { corruptMd5: true }), 0x8000);
    expect(parsePartitionTable(buf).md5Valid).toBe(false);
  });
});

describe("analyseMergedImage", () => {
  it("accepts a well-formed merged ESP32-S3 image and reports the NVS overlap", async () => {
    const r = await analyseMergedImage(makeMergedImage());
    expect(r.flashAddress).toBe(0);
    expect(r.appPartition.offset).toBe(0x10000);
    expect(r.overwritesNvs).toBe(true);
    expect(r.overwritesOtadata).toBe(true);
    expect(r.untouchedPartitions).toEqual(["app1", "ffat", "coredump"]);
    expect(r.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(r.md5).toMatch(/^[0-9a-f]{32}$/);
  });
  it("refuses an application-only image (meant for 0x10000)", async () => {
    const app = makeEspImage({ segments: [{ addr: 0x3c000020, data: filled(0x20000, 1) }], appDesc: true });
    await expectCode(analyseMergedImage(app), "app_only_image");
  });
  it("refuses images for another chip", async () => {
    await expectCode(analyseMergedImage(makeMergedImage({ bootloader: { chipId: 0 } })), "wrong_chip");
    await expectCode(analyseMergedImage(makeMergedImage({ app: { chipId: 5 } })), "wrong_chip");
  });
  it("refuses a damaged bootloader", async () => {
    await expectCode(analyseMergedImage(makeMergedImage({ bootloader: { corruptChecksum: true } })), "bootloader_invalid");
    await expectCode(analyseMergedImage(makeMergedImage({ bootloader: { corruptHash: true } })), "bootloader_invalid");
  });
  it("refuses a damaged application", async () => {
    await expectCode(analyseMergedImage(makeMergedImage({ app: { corruptHash: true } })), "app_invalid");
  });
  it("refuses a damaged partition table", async () => {
    await expectCode(analyseMergedImage(makeMergedImage({ partitionOpts: { corruptMd5: true } })), "partition_table_md5");
  });
  it("refuses a table without an app at 0x10000", async () => {
    const parts = DEFAULT_PARTITIONS.map((p) => (p.label === "app0" ? { ...p, offset: 0x20000 } : p));
    await expectCode(analyseMergedImage(makeMergedImage({ partitions: parts })), "no_app_partition");
  });
  it("refuses an image larger than its app partition", async () => {
    const parts = DEFAULT_PARTITIONS.map((p) => (p.label === "app0" ? { ...p, size: 0x1000 } : p));
    await expectCode(analyseMergedImage(makeMergedImage({ partitions: parts })), "app_too_large");
  });
  it("refuses a partition table that does not fit the declared flash size", async () => {
    await expectCode(analyseMergedImage(makeMergedImage({ bootloader: { flashSizeNibble: 1 } })), "image_exceeds_flash_size");
  });
  it("refuses random data and tiny files", async () => {
    await expectCode(analyseMergedImage(filled(0x20000, 0x00)), "not_esp_image");
    await expectCode(analyseMergedImage(filled(100, 0xe9)), "too_small");
  });
});
