/**
 * Read-only analysis of ESP32-S3 firmware images.
 *
 * Nothing in this module modifies the bytes it receives. It only answers
 * "is this a merged (bootloader + partition table + app) ESP32-S3 image that
 * is safe to write at offset 0x0?".
 */
import SparkMD5 from "spark-md5";

export const ESP_IMAGE_MAGIC = 0xe9;
export const ESP32S3_CHIP_ID = 9;
export const PARTITION_TABLE_OFFSET = 0x8000;
export const PARTITION_TABLE_MAX_LEN = 0xc00;
export const APP_DESC_MAGIC = 0xabcd5432;

const FLASH_MODES = ["QIO", "QOUT", "DIO", "DOUT"] as const;
const FLASH_SIZES = ["1MB", "2MB", "4MB", "8MB", "16MB", "32MB", "64MB", "128MB"] as const;
const FLASH_FREQS_S3: Record<number, string> = { 0x0: "40m", 0x1: "26m", 0x2: "20m", 0xf: "80m" };

export interface ImageSegment {
  loadAddress: number;
  length: number;
  fileOffset: number;
}

export interface ImageHeaderInfo {
  offset: number;
  segmentCount: number;
  flashMode: string;
  flashSize: string;
  flashSizeBytes: number;
  flashFreq: string;
  entryPoint: number;
  chipId: number;
  minChipRevFull: number;
  maxChipRevFull: number;
  hashAppended: boolean;
  segments: ImageSegment[];
  /** Length of the image including checksum and optional SHA-256 digest. */
  length: number;
  checksumValid: boolean;
  hashValid: boolean | null;
}

export interface PartitionEntry {
  label: string;
  type: number;
  subtype: number;
  offset: number;
  size: number;
  flags: number;
}

export interface PartitionTableInfo {
  entries: PartitionEntry[];
  md5Present: boolean;
  md5Valid: boolean;
}

export type ImageErrorCode =
  | "too_small"
  | "not_esp_image"
  | "app_only_image"
  | "wrong_chip"
  | "bootloader_invalid"
  | "partition_table_missing"
  | "partition_table_md5"
  | "no_app_partition"
  | "app_invalid"
  | "app_too_large"
  | "image_exceeds_flash_size";

export class ImageError extends Error {
  constructor(
    public readonly code: ImageErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ImageError";
  }
}

export interface MergedImageReport {
  size: number;
  sha256: string;
  md5: string;
  bootloader: ImageHeaderInfo;
  partitionTable: PartitionTableInfo;
  app: ImageHeaderInfo;
  appPartition: PartitionEntry;
  /** Fraction of the first app partition used by the application. */
  appPartitionUsage: number;
  /** True when the image bytes cover the NVS partition (settings will be reset). */
  overwritesNvs: boolean;
  /** True when the image bytes cover the otadata partition. */
  overwritesOtadata: boolean;
  /** Partitions located entirely beyond the end of the image (left untouched by a normal install). */
  untouchedPartitions: string[];
  /** The only offset this image may be written to. */
  flashAddress: 0;
}

const u32 = (b: Uint8Array, o: number) =>
  (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);

export function toHex(bytes: Uint8Array): string {
  let s = "";
  for (const x of bytes) s += x.toString(16).padStart(2, "0");
  return s;
}

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data as BufferSource);
  return toHex(new Uint8Array(digest));
}

export function md5Hex(data: Uint8Array): string {
  const copy = data.slice().buffer as ArrayBuffer;
  return SparkMD5.ArrayBuffer.hash(copy);
}

/**
 * Parse one ESP image (bootloader or application) starting at `offset`.
 * Validates the XOR checksum and, when present, the appended SHA-256 digest.
 */
export async function parseEspImage(data: Uint8Array, offset: number): Promise<ImageHeaderInfo> {
  if (data.length < offset + 24) throw new ImageError("too_small", "File too small for an ESP image header");
  if (data[offset] !== ESP_IMAGE_MAGIC) throw new ImageError("not_esp_image", `No ESP image magic at 0x${offset.toString(16)}`);

  const segmentCount = data[offset + 1];
  const flashMode = FLASH_MODES[data[offset + 2]] ?? `unknown(${data[offset + 2]})`;
  const sizeNibble = data[offset + 3] >> 4;
  const freqNibble = data[offset + 3] & 0x0f;
  const flashSize = FLASH_SIZES[sizeNibble] ?? `unknown(${sizeNibble})`;
  const flashSizeBytes = sizeNibble < FLASH_SIZES.length ? (1 << sizeNibble) * 1024 * 1024 : 0;
  const entryPoint = u32(data, offset + 4);
  // Extended header (16 bytes) at offset + 8
  const chipId = u16(data, offset + 12);
  const minChipRevFull = u16(data, offset + 15);
  const maxChipRevFull = u16(data, offset + 17);
  const hashAppended = data[offset + 23] === 1;

  if (segmentCount === 0 || segmentCount > 16) {
    throw new ImageError("not_esp_image", `Implausible segment count ${segmentCount}`);
  }

  const segments: ImageSegment[] = [];
  let pos = offset + 24;
  let checksum = 0xef;
  for (let i = 0; i < segmentCount; i++) {
    if (pos + 8 > data.length) throw new ImageError("too_small", "Truncated segment header");
    const loadAddress = u32(data, pos);
    const length = u32(data, pos + 4);
    const fileOffset = pos + 8;
    if (fileOffset + length > data.length) throw new ImageError("too_small", "Truncated segment data");
    for (let j = fileOffset; j < fileOffset + length; j++) checksum ^= data[j];
    segments.push({ loadAddress, length, fileOffset: fileOffset - offset });
    pos = fileOffset + length;
  }
  // Checksum byte is placed so that the image length (incl. checksum) is a multiple of 16.
  const relEnd = pos - offset;
  const checksumPos = offset + relEnd + (15 - (relEnd % 16));
  if (checksumPos >= data.length) throw new ImageError("too_small", "Missing checksum byte");
  const checksumValid = data[checksumPos] === checksum;
  let length = checksumPos + 1 - offset;

  let hashValid: boolean | null = null;
  if (hashAppended) {
    if (offset + length + 32 > data.length) throw new ImageError("too_small", "Missing appended SHA-256");
    const expected = toHex(data.subarray(offset + length, offset + length + 32));
    const actual = await sha256Hex(data.subarray(offset, offset + length));
    hashValid = expected === actual;
    length += 32;
  }

  return {
    offset,
    segmentCount,
    flashMode,
    flashSize,
    flashSizeBytes,
    flashFreq: FLASH_FREQS_S3[freqNibble] ?? `unknown(${freqNibble})`,
    entryPoint,
    chipId,
    minChipRevFull,
    maxChipRevFull,
    hashAppended,
    segments,
    length,
    checksumValid,
    hashValid,
  };
}

export function parsePartitionTable(data: Uint8Array, offset = PARTITION_TABLE_OFFSET): PartitionTableInfo {
  const entries: PartitionEntry[] = [];
  let md5Present = false;
  let md5Valid = false;
  for (let p = offset; p + 32 <= Math.min(data.length, offset + PARTITION_TABLE_MAX_LEN); p += 32) {
    const a = data[p];
    const b = data[p + 1];
    if (a === 0xaa && b === 0x50) {
      const labelBytes = data.subarray(p + 12, p + 28);
      const nul = labelBytes.indexOf(0);
      const label = new TextDecoder().decode(nul >= 0 ? labelBytes.subarray(0, nul) : labelBytes);
      entries.push({
        type: data[p + 2],
        subtype: data[p + 3],
        offset: u32(data, p + 4),
        size: u32(data, p + 8),
        label,
        flags: u32(data, p + 28),
      });
    } else if (a === 0xeb && b === 0xeb) {
      md5Present = true;
      const expected = toHex(data.subarray(p + 16, p + 32));
      md5Valid = md5Hex(data.subarray(offset, p)) === expected;
      break;
    } else {
      break;
    }
  }
  return { entries, md5Present, md5Valid };
}

function isAppOnlyImage(data: Uint8Array): boolean {
  // An application image carries esp_app_desc_t right after the first segment header.
  return data.length > 36 && data[0] === ESP_IMAGE_MAGIC && u32(data, 32) === APP_DESC_MAGIC;
}

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

/**
 * Analyse a merged ESP32-S3 image. Throws ImageError for anything that must be blocked.
 */
export async function analyseMergedImage(data: Uint8Array): Promise<MergedImageReport> {
  if (data.length < 0x10000 + 64) {
    if (isAppOnlyImage(data)) throw new ImageError("app_only_image", "This is an application-only image, not a merged image for 0x0");
    throw new ImageError("too_small", "File too small to be a merged ESP32-S3 image");
  }
  if (isAppOnlyImage(data)) {
    throw new ImageError("app_only_image", "This is an application-only image (normally written at 0x10000), not a merged image for 0x0");
  }

  const bootloader = await parseEspImage(data, 0);
  if (bootloader.chipId !== ESP32S3_CHIP_ID) {
    throw new ImageError("wrong_chip", `Image targets chip id ${bootloader.chipId}, expected ${ESP32S3_CHIP_ID} (ESP32-S3)`);
  }
  if (!bootloader.checksumValid || bootloader.hashValid === false) {
    throw new ImageError("bootloader_invalid", "Bootloader checksum or SHA-256 digest is invalid");
  }
  if (bootloader.offset + bootloader.length > PARTITION_TABLE_OFFSET) {
    throw new ImageError("bootloader_invalid", "Bootloader overlaps the partition table");
  }

  const partitionTable = parsePartitionTable(data);
  if (partitionTable.entries.length === 0) throw new ImageError("partition_table_missing", "No partition table at 0x8000");
  if (partitionTable.md5Present && !partitionTable.md5Valid) {
    throw new ImageError("partition_table_md5", "Partition table MD5 does not match");
  }

  const appPartition = partitionTable.entries.find((e) => e.type === 0x00 && e.offset === 0x10000);
  if (!appPartition) throw new ImageError("no_app_partition", "No application partition at 0x10000");

  const app = await parseEspImage(data, appPartition.offset);
  if (app.chipId !== ESP32S3_CHIP_ID) throw new ImageError("wrong_chip", "Application is not built for ESP32-S3");
  if (!app.checksumValid || app.hashValid === false) throw new ImageError("app_invalid", "Application checksum or SHA-256 digest is invalid");
  if (data.length > appPartition.offset + appPartition.size) {
    throw new ImageError("app_too_large", "Image is larger than the first application partition");
  }

  const tableEnd = Math.max(...partitionTable.entries.map((e) => e.offset + e.size));
  if (bootloader.flashSizeBytes > 0 && tableEnd > bootloader.flashSizeBytes) {
    throw new ImageError("image_exceeds_flash_size", "Partition table does not fit in the flash size declared by the bootloader");
  }

  const nvs = partitionTable.entries.find((e) => e.type === 0x01 && e.subtype === 0x02);
  const ota = partitionTable.entries.find((e) => e.type === 0x01 && e.subtype === 0x00);
  const end = data.length;

  return {
    size: data.length,
    sha256: await sha256Hex(data),
    md5: md5Hex(data),
    bootloader,
    partitionTable,
    app,
    appPartition,
    appPartitionUsage: (end - appPartition.offset) / appPartition.size,
    overwritesNvs: nvs ? overlaps(0, end, nvs.offset, nvs.offset + nvs.size) : false,
    overwritesOtadata: ota ? overlaps(0, end, ota.offset, ota.offset + ota.size) : false,
    untouchedPartitions: partitionTable.entries.filter((e) => e.offset >= end).map((e) => e.label),
    flashAddress: 0,
  };
}
