/**
 * Typed access to firmware/catalog.json, the single source of truth for
 * variants, releases, hashes, hardware compatibility and validation states.
 */
import rawCatalog from "../../firmware/catalog.json";

export type ReleaseStatus = "detected" | "pending_validation" | "validated";
export type HardwareStatus = "author-tested" | "user-reported" | "validated" | "untested";
export type Channel = "recommended" | "experimental";

export interface FileRef {
  name: string;
  size: number;
  sha256: string;
  url?: string;
}

export interface Release {
  id: string;
  label: string;
  buildDate: string;
  detectedAt: string;
  validatedAt: string | null;
  status: ReleaseStatus;
  /**
   * url: the author's official download link (shown to the user, never fetched by the page).
   * hostedPath: only with the author's permission (distribution "hosted"): path of our own copy,
   * relative to the site's firmware/ folder, fetched same-origin and checked against sha256/size.
   */
  archive: FileRef & { url: string; hostedPath?: string };
  binary: FileRef;
  changelog: string;
}

export interface Variant {
  id: string;
  channel: Channel;
  name: string;
  upstreamAnchor: string;
  archiveName: string;
  binaryName: string;
  chipFamily: "ESP32-S3";
  flashAddress: number;
  features: string[];
  requirements: string[];
  limitations?: string[];
  releases: Release[];
}

export interface HardwareProfile {
  id: string;
  name: string;
  notes: string;
  variants: Record<string, { status: HardwareStatus; source: string }>;
}

export interface Catalog {
  schemaVersion: 1;
  distribution: "user-supplied" | "hosted";
  upstream: { author: string; pageUrl: string; pageEncoding: string; lastChecked: string | null; licence: string };
  hardware: HardwareProfile[];
  variants: Variant[];
}

const RELEASE_STATUSES: ReleaseStatus[] = ["detected", "pending_validation", "validated"];
const HW_STATUSES: HardwareStatus[] = ["author-tested", "user-reported", "validated", "untested"];
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Returns a list of problems; an empty list means the catalogue is consistent. */
/** A plain relative path inside firmware/: no scheme, no "..", no leading slash. */
const HOSTED_PATH_RE = /^(?!.*\.\.)[A-Za-z0-9_-][A-Za-z0-9_./-]*\.zip$/;

export function validateCatalog(c: Catalog): string[] {
  const errors: string[] = [];
  if (c.schemaVersion !== 1) errors.push("schemaVersion must be 1");
  const variantIds = new Set<string>();
  const hashes = new Map<string, string>();
  for (const v of c.variants) {
    if (variantIds.has(v.id)) errors.push(`duplicate variant ${v.id}`);
    variantIds.add(v.id);
    if (v.chipFamily !== "ESP32-S3") errors.push(`${v.id}: unsupported chip family`);
    if (v.flashAddress !== 0) errors.push(`${v.id}: merged images must be flashed at 0x0`);
    const releaseIds = new Set<string>();
    for (const r of v.releases) {
      const where = `${v.id}/${r.id}`;
      if (releaseIds.has(r.id)) errors.push(`${where}: duplicate release`);
      releaseIds.add(r.id);
      if (!RELEASE_STATUSES.includes(r.status)) errors.push(`${where}: invalid status ${r.status}`);
      if (r.status === "validated" && !r.validatedAt) errors.push(`${where}: validated release needs validatedAt`);
      if (r.status !== "validated" && r.validatedAt) errors.push(`${where}: validatedAt set on a non-validated release`);
      for (const d of [r.buildDate, r.detectedAt, r.validatedAt]) if (d && !DATE_RE.test(d)) errors.push(`${where}: bad date ${d}`);
      for (const f of [r.archive, r.binary]) {
        if (!SHA256_RE.test(f.sha256)) errors.push(`${where}: bad sha256 for ${f.name}`);
        if (!(f.size > 0)) errors.push(`${where}: bad size for ${f.name}`);
      }
      if (!/^https?:\/\//.test(r.archive.url)) errors.push(`${where}: archive url must be http(s)`);
      if (r.archive.hostedPath !== undefined && !HOSTED_PATH_RE.test(r.archive.hostedPath)) errors.push(`${where}: unsafe hostedPath`);
      if (c.distribution === "hosted" && !r.archive.hostedPath) errors.push(`${where}: hosted distribution needs hostedPath`);
      const other = hashes.get(r.binary.sha256);
      if (other) errors.push(`${where}: binary hash already used by ${other}`);
      hashes.set(r.binary.sha256, where);
    }
  }
  for (const h of c.hardware) {
    for (const [vid, s] of Object.entries(h.variants)) {
      if (!variantIds.has(vid)) errors.push(`${h.id}: unknown variant ${vid}`);
      if (!HW_STATUSES.includes(s.status)) errors.push(`${h.id}/${vid}: invalid status ${s.status}`);
    }
  }
  return errors;
}

export const catalog = rawCatalog as Catalog;

export function latestRelease(v: Variant): Release | undefined {
  return [...v.releases].sort((a, b) => b.buildDate.localeCompare(a.buildDate))[0];
}

export function latestValidatedRelease(v: Variant): Release | undefined {
  return [...v.releases].filter((r) => r.status === "validated").sort((a, b) => b.buildDate.localeCompare(a.buildDate))[0];
}

/** The release to offer for download: the latest validated one, else the latest detected one. */
export function releaseToOffer(v: Variant): Release | undefined {
  return latestValidatedRelease(v) ?? latestRelease(v);
}

export interface KnownBinary {
  variant: Variant;
  release: Release;
}

export function findBinaryByHash(c: Catalog, sha256: string): KnownBinary | undefined {
  for (const variant of c.variants) {
    for (const release of variant.releases) {
      if (release.binary.sha256 === sha256) return { variant, release };
    }
  }
  return undefined;
}

export function findArchiveByHash(c: Catalog, sha256: string): KnownBinary | undefined {
  for (const variant of c.variants) {
    for (const release of variant.releases) {
      if (release.archive.sha256 === sha256) return { variant, release };
    }
  }
  return undefined;
}

/** Variants that may be offered for a hardware profile. Anything not listed is never offered. */
export function variantsForHardware(c: Catalog, hardwareId: string): Variant[] {
  const hw = c.hardware.find((h) => h.id === hardwareId);
  if (!hw) return [];
  return c.variants.filter((v) => v.id in hw.variants);
}

export function isVariantAllowed(c: Catalog, hardwareId: string, variantId: string): boolean {
  return variantsForHardware(c, hardwareId).some((v) => v.id === variantId);
}

export function allBinaryNames(c: Catalog): string[] {
  return [...new Set(c.variants.flatMap((v) => [v.binaryName, ...v.releases.map((r) => r.binary.name)]))];
}
