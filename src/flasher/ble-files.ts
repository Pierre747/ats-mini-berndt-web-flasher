/**
 * "Prepare Bluetooth": add two empty files, `ble` and `noserial`, to the radio's USB drive (the `ffat` partition).
 *
 * The author's Bluetooth build needs both files; users normally create them by hand on the USB drive.
 * An empty file is only a 32-byte entry in the root directory (no data cluster, no FAT change), so this
 * changes exactly what a computer would change: one 4 KB sector of the root directory, nothing else.
 *
 * Safety: the drive is read first and only a plain FAT layout we fully understand is accepted. Anything else
 * (blank drive, unexpected geometry, damaged directory, long-file-name or deleted entries in the way) is
 * refused, and the user is shown the manual procedure instead. Existing files are never touched.
 *
 * Status: validated on an ATS Mini V4 (2026-12-15); runs after every verified install of the Bluetooth build.
 */
import type { PartitionEntry } from "../firmware/image";

export const BLE_FILES = ["ble", "noserial"] as const;

/** ESP-IDF data partition, subtype "fat". */
const DATA_TYPE = 0x01;
const FAT_SUBTYPE = 0x81;

export type BleFilesRefusal =
  | "no_fat_partition" // no ffat partition in the radio's partition table
  | "blank" // never formatted (erased flash): the firmware has not created its drive yet
  | "not_fat" // the first sector is not a FAT boot sector
  | "unexpected_layout" // a FAT we do not fully understand: refuse rather than guess
  | "directory_full"; // no free root-directory slot

export class BleFilesError extends Error {
  constructor(
    readonly code: BleFilesRefusal,
    message: string,
  ) {
    super(message);
    this.name = "BleFilesError";
  }
}

export interface FatGeometry {
  bytesPerSector: number;
  reservedSectors: number;
  fatCount: number;
  sectorsPerFat: number;
  rootEntries: number;
  totalSectors: number;
  /** Offset of the root directory from the start of the partition, in bytes. */
  rootOffset: number;
  rootSize: number;
}

const u16 = (d: Uint8Array, o: number) => d[o] | (d[o + 1] << 8);
const u32 = (d: Uint8Array, o: number) => (d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0;

export function findFatPartition(entries: readonly PartitionEntry[]): PartitionEntry {
  const fat = entries.filter((e) => e.type === DATA_TYPE && e.subtype === FAT_SUBTYPE);
  const ffat = fat.find((e) => e.label === "ffat") ?? (fat.length === 1 ? fat[0] : undefined);
  if (!ffat) throw new BleFilesError("no_fat_partition", "No FAT partition in the partition table");
  return ffat;
}

/** Reads the boot sector. Only accepts the plain FAT12/FAT16 layout with a fixed root directory. */
export function parseBootSector(boot: Uint8Array, partitionSize: number): FatGeometry {
  if (boot.length < 512) throw new BleFilesError("not_fat", "Boot sector too short");
  if (boot.subarray(0, 512).every((b) => b === 0xff)) throw new BleFilesError("blank", "The drive has never been formatted");
  const jumpOk = boot[0] === 0xeb || boot[0] === 0xe9;
  const signatureOk = boot[510] === 0x55 && boot[511] === 0xaa;
  if (!jumpOk || !signatureOk) throw new BleFilesError("not_fat", "No FAT boot sector at the start of the drive");

  const bytesPerSector = u16(boot, 11);
  const sectorsPerCluster = boot[13];
  const reservedSectors = u16(boot, 14);
  const fatCount = boot[16];
  const rootEntries = u16(boot, 17);
  const total16 = u16(boot, 19);
  const sectorsPerFat = u16(boot, 22);
  const totalSectors = total16 || u32(boot, 32);

  const sane =
    [512, 1024, 2048, 4096].includes(bytesPerSector) &&
    sectorsPerCluster >= 1 &&
    (sectorsPerCluster & (sectorsPerCluster - 1)) === 0 &&
    reservedSectors >= 1 &&
    (fatCount === 1 || fatCount === 2) &&
    sectorsPerFat >= 1 && // 0 means FAT32, which has no fixed root directory
    rootEntries >= 16 &&
    (rootEntries * 32) % bytesPerSector === 0 &&
    totalSectors >= 1 &&
    totalSectors * bytesPerSector <= partitionSize;
  if (!sane) throw new BleFilesError("unexpected_layout", "Unexpected FAT geometry");

  const rootOffset = (reservedSectors + fatCount * sectorsPerFat) * bytesPerSector;
  const rootSize = rootEntries * 32;
  if (rootOffset + rootSize > totalSectors * bytesPerSector) throw new BleFilesError("unexpected_layout", "Root directory out of range");
  return { bytesPerSector, reservedSectors, fatCount, sectorsPerFat, rootEntries, totalSectors, rootOffset, rootSize };
}

/** "ble" -> "BLE        " (8.3, space padded). */
function shortName(name: string): string {
  return name.toUpperCase().padEnd(11, " ");
}

function entryName(dir: Uint8Array, o: number): string {
  return String.fromCharCode(...dir.subarray(o, o + 11));
}

/** FAT date and time fields for a JavaScript date (local time, 2-second resolution). */
export function fatDateTime(d: Date): { date: number; time: number } {
  const year = Math.min(Math.max(d.getFullYear(), 1980), 2107);
  return {
    date: ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
  };
}

function emptyFileEntry(name: string, now: Date): Uint8Array {
  const e = new Uint8Array(32);
  for (let i = 0; i < 11; i++) e[i] = shortName(name).charCodeAt(i);
  e[11] = 0x20; // archive
  e[12] = 0x08; // shown in lower case ("ble", "noserial"), like a computer would create it
  const { date, time } = fatDateTime(now);
  for (const [o, v] of [
    [14, time],
    [16, date],
    [18, date],
    [22, time],
    [24, date],
  ] as const) {
    e[o] = v & 0xff;
    e[o + 1] = v >> 8;
  }
  // start cluster 0 and size 0: an empty file uses no data cluster and no FAT entry
  return e;
}

export interface BleFilesPlan {
  /** Files that already exist and are left as they are. */
  present: string[];
  /** Files that will be created. Empty when there is nothing to do. */
  created: string[];
  /** The new root directory (same length as the one read). */
  root: Uint8Array;
  /** Indexes of the root-directory sectors that change (relative to the root directory). */
  changedSectors: number[];
}

/**
 * Adds the missing empty files to a copy of the root directory.
 * Refuses (throws) on anything unusual, so that nothing is written in doubt.
 */
export function planBleFiles(root: Uint8Array, geometry: FatGeometry, now = new Date()): BleFilesPlan {
  if (root.length !== geometry.rootSize) throw new BleFilesError("unexpected_layout", "Root directory size mismatch");
  const existing = new Set<string>();
  const free: number[] = [];
  let ended = false;
  for (let o = 0; o < root.length; o += 32) {
    const first = root[o];
    if (ended) {
      // After the end marker every entry must be unused too; anything else is a directory we do not trust.
      if (first !== 0x00) throw new BleFilesError("unexpected_layout", "Data after the end of the directory");
      free.push(o);
      continue;
    }
    if (first === 0x00) {
      ended = true;
      free.push(o);
      continue;
    }
    if (first === 0xff) throw new BleFilesError("unexpected_layout", "Erased bytes inside the directory");
    if (first === 0xe5) continue; // deleted: left alone, we only use never-used slots
    const attr = root[o + 11];
    if (attr === 0x0f) continue; // long-file-name part, belongs to the next short entry
    if (attr & 0x08) continue; // volume label
    existing.add(entryName(root, o));
  }

  const present = BLE_FILES.filter((n) => existing.has(shortName(n)));
  const missing = BLE_FILES.filter((n) => !existing.has(shortName(n)));
  const out = root.slice();
  if (missing.length === 0) return { present: [...present], created: [], root: out, changedSectors: [] };
  // Keep at least one end-marker slot after our entries when the directory is not full.
  if (free.length < missing.length) throw new BleFilesError("directory_full", "No free entry in the root directory");

  const changed = new Set<number>();
  missing.forEach((name, i) => {
    const o = free[i];
    out.set(emptyFileEntry(name, now), o);
    changed.add(Math.floor(o / geometry.bytesPerSector));
  });
  return { present: [...present], created: [...missing], root: out, changedSectors: [...changed].sort((a, b) => a - b) };
}
