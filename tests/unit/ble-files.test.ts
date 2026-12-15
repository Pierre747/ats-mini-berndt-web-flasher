import { describe, expect, it } from "vitest";
import { BleFilesError, fatDateTime, findFatPartition, parseBootSector, planBleFiles } from "../../src/flasher/ble-files";
import { md5Hex, parsePartitionTable } from "../../src/firmware/image";
import { FlashError, FlasherSession, type LoaderLike } from "../../src/flasher/session";
import { makePartitionTable } from "../helpers/synth";

const SECTOR = 4096;
const FFAT = 0x290000;
const FFAT_SIZE = 0x160000;

/**
 * A synthetic drive with the same geometry as the ATS Mini's (4096-byte sectors, 1 FAT, 512 root entries,
 * 346 sectors), holding one file. Built from scratch here: no real backup is used in tests.
 */
function makeDrive(o: { files?: string[]; extra?: (img: Uint8Array) => void; blank?: boolean } = {}): Uint8Array {
  const img = new Uint8Array(FFAT_SIZE).fill(0xff);
  if (o.blank) return img;
  const fs = new Uint8Array(346 * SECTOR);
  const b = fs;
  b.set([0xeb, 0xfe, 0x90], 0);
  b.set(new TextEncoder().encode("MSDOS5.0"), 3);
  const w16 = (off: number, v: number) => ((b[off] = v & 0xff), (b[off + 1] = v >> 8));
  w16(11, SECTOR);
  b[13] = 1;
  w16(14, 1);
  b[16] = 1;
  w16(17, 512);
  w16(19, 346);
  b[21] = 0xf8;
  w16(22, 1);
  b[510] = 0x55;
  b[511] = 0xaa;
  fs.set([0xf8, 0xff, 0xff, 0xff, 0x0f], SECTOR); // FAT: media, EOC, cluster 2 used
  const root = 2 * SECTOR;
  (o.files ?? ["TEST    TXT"]).forEach((name, i) => {
    const e = root + i * 32;
    fs.set(new TextEncoder().encode(name), e);
    fs[e + 11] = 0x20;
    fs[e + 26] = 2;
    fs[e + 28] = 37;
  });
  o.extra?.(fs);
  img.set(fs, 0);
  return img;
}

const geo = (drive: Uint8Array) => parseBootSector(drive.subarray(0, SECTOR), FFAT_SIZE);
const rootOf = (drive: Uint8Array) => {
  const g = geo(drive);
  return drive.slice(g.rootOffset, g.rootOffset + g.rootSize);
};
const names = (root: Uint8Array) => {
  const out: string[] = [];
  for (let o = 0; o < root.length && root[o] !== 0; o += 32) if (root[o] !== 0xe5 && root[o + 11] !== 0x0f) out.push(String.fromCharCode(...root.subarray(o, o + 11)).trim());
  return out;
};
const NOW = new Date(2026, 11, 15, 10, 30, 0);

describe("ble / noserial files on the USB drive", () => {
  it("finds the ffat partition in the radio's partition table", () => {
    const pt = parsePartitionTable(makePartitionTable(), 0);
    expect(findFatPartition(pt.entries)).toMatchObject({ offset: FFAT, size: FFAT_SIZE });
    expect(() => findFatPartition(pt.entries.filter((e) => e.subtype !== 0x81))).toThrow(BleFilesError);
  });

  it("reads the ATS Mini drive geometry", () => {
    expect(geo(makeDrive())).toMatchObject({ bytesPerSector: 4096, fatCount: 1, rootEntries: 512, totalSectors: 346, rootOffset: 0x2000, rootSize: 0x4000 });
  });

  it("adds two empty files next to the existing ones, changing a single sector", () => {
    const drive = makeDrive();
    const root = rootOf(drive);
    const plan = planBleFiles(root, geo(drive), NOW);
    expect(plan.created).toEqual(["ble", "noserial"]);
    expect(plan.changedSectors).toEqual([0]);
    expect(names(plan.root)).toEqual(["TEST    TXT", "BLE", "NOSERIAL"]);
    // the existing entry is untouched, the new ones are empty (cluster 0, size 0), archive, lower-case flag
    expect(plan.root.subarray(0, 32)).toEqual(root.subarray(0, 32));
    for (const o of [32, 64]) {
      const e = plan.root.subarray(o, o + 32);
      expect(e[11]).toBe(0x20);
      expect(e[12]).toBe(0x08);
      expect(e[26] | (e[27] << 8)).toBe(0);
      expect(e[28] | e[29] | e[30] | e[31]).toBe(0);
      const { date } = fatDateTime(NOW);
      expect(e[24] | (e[25] << 8)).toBe(date);
    }
    // everything after our two entries is still the end of the directory
    expect(plan.root.subarray(96).every((b) => b === 0)).toBe(true);
  });

  it("does nothing when both files already exist, and only adds the missing one otherwise", () => {
    const both = makeDrive({ files: ["BLE        ", "NOSERIAL   "] });
    expect(planBleFiles(rootOf(both), geo(both), NOW)).toMatchObject({ created: [], present: ["ble", "noserial"], changedSectors: [] });
    const one = makeDrive({ files: ["TEST    TXT", "BLE        "] });
    const plan = planBleFiles(rootOf(one), geo(one), NOW);
    expect(plan.created).toEqual(["noserial"]);
    expect(names(plan.root)).toEqual(["TEST    TXT", "BLE", "NOSERIAL"]);
  });

  it("never reuses deleted entries and skips long-file-name parts", () => {
    const drive = makeDrive({
      files: ["TEST    TXT"],
      extra: (fs) => {
        fs[0x2000 + 32] = 0xe5; // a deleted entry
        fs[0x2000 + 33] = 0x41;
        fs[0x2000 + 32 + 11] = 0x20;
        fs[0x2000 + 64] = 0x41; // a long-file-name part
        fs[0x2000 + 64 + 11] = 0x0f;
        fs.set(new TextEncoder().encode("LONGNA~1TXT"), 0x2000 + 96);
        fs[0x2000 + 96 + 11] = 0x20;
      },
    });
    const plan = planBleFiles(rootOf(drive), geo(drive), NOW);
    expect(plan.root[32]).toBe(0xe5);
    expect(String.fromCharCode(...plan.root.subarray(128, 139))).toBe("BLE        ");
    expect(String.fromCharCode(...plan.root.subarray(160, 171))).toBe("NOSERIAL   ");
  });

  it("refuses a blank drive, a non-FAT start, FAT32, and damaged or full directories", () => {
    const code = (f: () => unknown) => {
      try {
        f();
      } catch (e) {
        return (e as BleFilesError).code;
      }
      return "no error";
    };
    expect(code(() => geo(makeDrive({ blank: true })))).toBe("blank");
    expect(code(() => geo(makeDrive({ extra: (fs) => (fs[510] = 0) })))).toBe("not_fat");
    expect(code(() => geo(makeDrive({ extra: (fs) => ((fs[22] = 0), (fs[23] = 0)) })))).toBe("unexpected_layout");
    expect(code(() => geo(makeDrive({ extra: (fs) => ((fs[19] = 0xff), (fs[20] = 0xff)) })))).toBe("unexpected_layout");
    const erased = makeDrive({ extra: (fs) => fs.fill(0xff, 0x2000 + 32, 0x2000 + 64) });
    expect(code(() => planBleFiles(rootOf(erased), geo(erased), NOW))).toBe("unexpected_layout");
    const afterEnd = makeDrive({ extra: (fs) => (fs[0x2000 + 96] = 0x41) });
    expect(code(() => planBleFiles(rootOf(afterEnd), geo(afterEnd), NOW))).toBe("unexpected_layout");
    const full = makeDrive({ files: Array.from({ length: 511 }, (_, i) => `F${String(i).padStart(7, "0")}TXT`) });
    expect(code(() => planBleFiles(rootOf(full), geo(full), NOW))).toBe("directory_full");
  });
});

/** A 4 MB flash with the partition table and the synthetic drive, behind the loader interface. */
function fakeRadio(drive: Uint8Array, o: { corruptWrites?: number } = {}) {
  const flash = new Uint8Array(4 * 1024 * 1024).fill(0xff);
  flash.set(makePartitionTable(), 0x8000);
  flash.set(drive, FFAT);
  const writes: number[] = [];
  let corrupt = o.corruptWrites ?? 0;
  const loader: LoaderLike = {
    chip: {
      CHIP_NAME: "ESP32-S3",
      getChipDescription: async () => "ESP32-S3 (QFN56) (revision v0.2)",
      getChipFeatures: async () => [],
      readMac: async () => "f4:12:fa:00:00:01",
    },
    main: async () => "ok",
    detectFlashSize: async () => "4MB",
    eraseFlash: async () => undefined,
    writeFlash: async (opts) => {
      for (const f of opts.fileArray) {
        writes.push(f.address);
        flash.set(f.data, f.address);
        if (corrupt > 0) {
          corrupt--;
          flash[f.address + 40] ^= 1;
        }
      }
    },
    flashMd5sum: async (addr, size) => md5Hex(flash.subarray(addr, addr + size)),
    readFlash: async (addr, size) => flash.slice(addr, addr + size),
    after: async () => undefined,
  };
  return { loader, flash, writes };
}

describe("FlasherSession.prepareBleFiles", () => {
  it("writes only the root-directory sector of the drive, verified, and is idempotent", async () => {
    const drive = makeDrive();
    const radio = fakeRadio(drive);
    const before = radio.flash.slice();
    const session = await FlasherSession.fromLoader(radio.loader, { disconnect: async () => undefined }, null);
    const plan = await session.prepareBleFiles(NOW);
    expect(plan.created).toEqual(["ble", "noserial"]);
    expect(radio.writes).toEqual([FFAT + 0x2000]);
    const changed = [...radio.flash.keys()].filter((i) => radio.flash[i] !== before[i]);
    expect(Math.min(...changed)).toBeGreaterThanOrEqual(FFAT + 0x2000);
    expect(Math.max(...changed)).toBeLessThan(FFAT + 0x3000);
    expect(names(radio.flash.slice(FFAT + 0x2000, FFAT + 0x6000))).toEqual(["TEST    TXT", "BLE", "NOSERIAL"]);
    // second run: nothing to do, nothing written
    const again = await session.prepareBleFiles(NOW);
    expect(again.created).toEqual([]);
    expect(radio.writes).toHaveLength(1);
  });

  it("writes nothing on a blank drive", async () => {
    const radio = fakeRadio(makeDrive({ blank: true }));
    const session = await FlasherSession.fromLoader(radio.loader, { disconnect: async () => undefined }, null);
    await expect(session.prepareBleFiles(NOW)).rejects.toMatchObject({ code: "blank" });
    expect(radio.writes).toEqual([]);
  });

  it("puts the original sector back when the written one does not verify", async () => {
    const radio = fakeRadio(makeDrive(), { corruptWrites: 1 });
    const before = radio.flash.slice();
    const session = await FlasherSession.fromLoader(radio.loader, { disconnect: async () => undefined }, null);
    const err = await session.prepareBleFiles(NOW).catch((e) => e);
    expect(err).toBeInstanceOf(FlashError);
    expect((err as FlashError).code).toBe("verify_failed");
    expect(radio.writes).toEqual([FFAT + 0x2000, FFAT + 0x2000]);
    expect(radio.flash).toEqual(before);
  });
});
