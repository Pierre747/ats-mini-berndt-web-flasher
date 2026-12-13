/**
 * Defensive, in-browser extraction of the single firmware binary from an
 * upstream ZIP archive. Nothing is written to disk; only the expected .bin is
 * decompressed, after its name and declared size have been checked.
 */
import { unzipSync, type UnzipFileInfo } from "fflate";

export const ARCHIVE_LIMITS = {
  maxArchiveBytes: 8 * 1024 * 1024,
  maxEntries: 32,
  /** A merged image can never exceed the 4 MB flash declared by these builds. */
  maxBinaryBytes: 4 * 1024 * 1024,
  maxTotalUncompressedBytes: 16 * 1024 * 1024,
} as const;

export type ArchiveErrorCode =
  | "archive_too_large"
  | "not_a_zip"
  | "too_many_entries"
  | "unsafe_path"
  | "no_binary"
  | "ambiguous_binary"
  | "binary_too_large"
  | "corrupt_archive";

export class ArchiveError extends Error {
  constructor(
    public readonly code: ArchiveErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ArchiveError";
  }
}

export interface ExtractedBinary {
  name: string;
  data: Uint8Array;
  /** Other small text entries found next to the binary (e.g. SUCCESS.txt), for display only. */
  notes: Record<string, string>;
  entries: string[];
}

export function isZip(data: Uint8Array): boolean {
  return data.length >= 4 && data[0] === 0x50 && data[1] === 0x4b && data[2] === 0x03 && data[3] === 0x04;
}

export function isUnsafePath(name: string): boolean {
  return (
    name.startsWith("/") ||
    name.startsWith("\\") ||
    /^[a-zA-Z]:/.test(name) ||
    name.includes("\\") ||
    name.split("/").some((part) => part === "..") ||
    name.includes("\0")
  );
}

const baseName = (name: string) => name.split("/").pop() ?? name;

/**
 * Pick the firmware binary in a ZIP archive.
 * @param preferredNames binary names known from the catalogue (case-insensitive); used to resolve several .bin files.
 */
export function extractFirmwareBinary(zip: Uint8Array, preferredNames: string[] = []): ExtractedBinary {
  if (zip.length > ARCHIVE_LIMITS.maxArchiveBytes) throw new ArchiveError("archive_too_large", "Archive is larger than allowed");
  if (!isZip(zip)) throw new ArchiveError("not_a_zip", "File is not a ZIP archive");

  const seen: UnzipFileInfo[] = [];
  let total = 0;
  let violation: ArchiveError | null = null;
  const textNotes = new Set<string>();
  const binaries: string[] = [];

  // First pass: inspect entry metadata only (the filter decides what gets inflated).
  try {
    unzipSync(zip, {
      filter: (f) => {
        seen.push(f);
        if (violation) return false;
        if (seen.length > ARCHIVE_LIMITS.maxEntries) violation = new ArchiveError("too_many_entries", "Too many entries in archive");
        else if (isUnsafePath(f.name)) violation = new ArchiveError("unsafe_path", `Unsafe path in archive: ${f.name}`);
        total += f.originalSize;
        if (!violation && total > ARCHIVE_LIMITS.maxTotalUncompressedBytes) {
          violation = new ArchiveError("archive_too_large", "Archive expands to more than allowed");
        }
        if (f.name.endsWith("/")) return false;
        if (/\.bin$/i.test(f.name)) binaries.push(f.name);
        else if (/\.txt$/i.test(f.name) && f.originalSize <= 4096) textNotes.add(f.name);
        return false;
      },
    });
  } catch (e) {
    throw new ArchiveError("corrupt_archive", `Archive could not be read: ${(e as Error).message}`);
  }
  if (violation) throw violation;
  if (binaries.length === 0) throw new ArchiveError("no_binary", "No .bin file in archive");

  let chosen: string;
  if (binaries.length === 1) {
    chosen = binaries[0];
  } else {
    const wanted = preferredNames.map((n) => n.toLowerCase());
    const matches = binaries.filter((b) => wanted.includes(baseName(b).toLowerCase()));
    if (matches.length !== 1) throw new ArchiveError("ambiguous_binary", `Several .bin files found: ${binaries.join(", ")}`);
    chosen = matches[0];
  }
  const info = seen.find((f) => f.name === chosen)!;
  if (info.originalSize > ARCHIVE_LIMITS.maxBinaryBytes) throw new ArchiveError("binary_too_large", "Binary is larger than 4 MB");

  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zip, { filter: (f) => f.name === chosen || textNotes.has(f.name) });
  } catch (e) {
    throw new ArchiveError("corrupt_archive", `Archive could not be decompressed: ${(e as Error).message}`);
  }
  const data = files[chosen];
  if (!data) throw new ArchiveError("corrupt_archive", "Binary could not be decompressed");
  if (data.length > ARCHIVE_LIMITS.maxBinaryBytes || data.length !== info.originalSize) {
    throw new ArchiveError("binary_too_large", "Decompressed size does not match the archive directory");
  }

  const notes: Record<string, string> = {};
  for (const name of textNotes) {
    if (files[name]) notes[baseName(name)] = new TextDecoder("utf-8", { fatal: false }).decode(files[name]).trim();
  }
  return { name: baseName(chosen), data, notes, entries: seen.map((f) => f.name) };
}
