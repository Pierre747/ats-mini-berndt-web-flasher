/**
 * From a user-supplied file (ZIP or BIN) to an analysed, identified image.
 */
import { extractFirmwareBinary, isZip } from "./archive";
import { analyseMergedImage, sha256Hex, type MergedImageReport } from "./image";
import { allBinaryNames, findArchiveByHash, findBinaryByHash, isVariantAllowed, type Catalog, type KnownBinary } from "./catalog";

export interface LoadedFirmware {
  sourceName: string;
  fromArchive: boolean;
  archiveSha256?: string;
  binaryName: string;
  data: Uint8Array;
  notes: Record<string, string>;
  report: MergedImageReport;
  /** Catalogue entry matching the binary SHA-256, if any. */
  known?: KnownBinary;
}

export async function loadFirmwareFile(bytes: Uint8Array, sourceName: string, catalog: Catalog): Promise<LoadedFirmware> {
  let data = bytes;
  let binaryName = sourceName;
  let notes: Record<string, string> = {};
  let archiveSha256: string | undefined;
  const fromArchive = isZip(bytes);
  if (fromArchive) {
    archiveSha256 = await sha256Hex(bytes);
    const extracted = extractFirmwareBinary(bytes, allBinaryNames(catalog));
    data = extracted.data;
    binaryName = extracted.name;
    notes = extracted.notes;
  }
  const report = await analyseMergedImage(data);
  const known = findBinaryByHash(catalog, report.sha256);
  return { sourceName, fromArchive, archiveSha256, binaryName, data, notes, report, known };
}

export type InstallBlocker =
  | "no_hardware"
  | "no_variant"
  | "no_firmware"
  | "variant_not_allowed"
  | "variant_mismatch"
  | "unknown_binary"
  | "not_connected";

export interface SelectionState {
  hardwareId: string | null;
  variantId: string | null;
  firmware: LoadedFirmware | null;
  unknownOverride: boolean;
  connected: boolean;
}

/**
 * Pure decision function: which blockers prevent installation right now.
 * An empty list means the Install button may be enabled (a confirmation dialog still follows).
 */
export function installBlockers(s: SelectionState, catalog: Catalog): InstallBlocker[] {
  const out: InstallBlocker[] = [];
  if (!s.hardwareId) out.push("no_hardware");
  if (!s.variantId) out.push("no_variant");
  if (s.hardwareId && s.variantId && !isVariantAllowed(catalog, s.hardwareId, s.variantId)) out.push("variant_not_allowed");
  if (!s.firmware) out.push("no_firmware");
  else if (s.firmware.known) {
    if (s.variantId && s.firmware.known.variant.id !== s.variantId) out.push("variant_mismatch");
    if (s.hardwareId && !isVariantAllowed(catalog, s.hardwareId, s.firmware.known.variant.id)) out.push("variant_not_allowed");
  } else if (!s.unknownOverride) {
    out.push("unknown_binary");
  }
  if (!s.connected) out.push("not_connected");
  return [...new Set(out)];
}

/** Archive identified by its own hash (informational: the binary hash is what matters). */
export function identifyArchive(catalog: Catalog, fw: LoadedFirmware): KnownBinary | undefined {
  return fw.archiveSha256 ? findArchiveByHash(catalog, fw.archiveSha256) : undefined;
}
