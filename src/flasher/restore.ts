/**
 * Restoring a full-flash backup made by this flasher (or by `esptool read-flash 0 ALL`).
 * Pure checks only: the file must be a whole-flash copy of this very size, start with a valid ESP32-S3
 * bootloader and partition table, and match its `.sha256` file when one is given. Nothing is written here.
 */
import { ESP32S3_CHIP_ID, md5Hex, parseEspImage, parsePartitionTable, sha256Hex } from "../firmware/image";

export type RestoreErrorCode = "size_mismatch" | "not_a_backup" | "wrong_chip" | "sha_mismatch" | "sha_file_invalid";

export class RestoreError extends Error {
  constructor(
    public readonly code: RestoreErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "RestoreError";
  }
}

export interface BackupCheck {
  size: number;
  sha256: string;
  md5: string;
  /** MAC address read from a file name like `ats-mini-backup-f412fa000001-….bin`, if any. */
  macInName: string | null;
  /** null when the name carries no MAC. */
  sameRadio: boolean | null;
  /** null when no `.sha256` file was given. */
  shaFileMatches: boolean | null;
}

const normMac = (mac: string) => mac.toLowerCase().replace(/[^0-9a-f]/g, "");

export function macFromBackupName(name: string): string | null {
  const m = /ats-mini-backup-([0-9a-f]{12})-/i.exec(name);
  return m ? m[1].toLowerCase() : null;
}

/** First 64-hex word of a `.sha256` file (`sha256sum` and our own format: "<hash>  <name>"). */
export function parseShaFile(text: string): string {
  const m = /^\s*([0-9a-f]{64})\b/i.exec(text);
  if (!m) throw new RestoreError("sha_file_invalid", "The .sha256 file does not start with a SHA-256 hash");
  return m[1].toLowerCase();
}

/** Contents of the `.sha256` file saved next to a backup (same format as `sha256sum`). */
export function shaFileText(sha256: string, fileName: string): string {
  return `${sha256}  ${fileName}\n`;
}

export async function checkBackup(
  data: Uint8Array,
  fileName: string,
  device: { flashSizeBytes: number | undefined; mac: string },
  shaFile?: string,
): Promise<BackupCheck> {
  if (!device.flashSizeBytes || data.length !== device.flashSizeBytes) {
    throw new RestoreError("size_mismatch", `Backup is ${data.length} bytes, the radio's flash is ${device.flashSizeBytes ?? "unknown"} bytes`);
  }
  let chipId: number;
  try {
    const boot = await parseEspImage(data, 0);
    if (!boot.checksumValid || boot.hashValid === false) throw new Error("bootloader checksum");
    chipId = boot.chipId;
  } catch {
    throw new RestoreError("not_a_backup", "No valid bootloader at 0x0");
  }
  if (chipId !== ESP32S3_CHIP_ID) throw new RestoreError("wrong_chip", `Bootloader is for chip id ${chipId}, not ESP32-S3`);
  const pt = parsePartitionTable(data);
  if (pt.entries.length === 0 || (pt.md5Present && !pt.md5Valid)) throw new RestoreError("not_a_backup", "No valid partition table at 0x8000");

  const sha256 = await sha256Hex(data);
  let shaFileMatches: boolean | null = null;
  if (shaFile !== undefined) {
    shaFileMatches = parseShaFile(shaFile) === sha256;
    if (!shaFileMatches) throw new RestoreError("sha_mismatch", "The backup does not match its .sha256 file");
  }
  const macInName = macFromBackupName(fileName);
  return {
    size: data.length,
    sha256,
    md5: md5Hex(data),
    macInName,
    sameRadio: macInName === null ? null : macInName === normMac(device.mac),
    shaFileMatches,
  };
}
