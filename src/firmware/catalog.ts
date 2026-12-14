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
  /**
   * Set (date) when the author no longer serves this exact file (replaced or removed upstream). The entry is
   * kept so that the file is still recognised by its hash, but it is no longer fetched nor offered.
   */
  retiredAt?: string | null;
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
  upstream: {
    author: string;
    pageUrl: string;
    pageEncoding: string;
    lastChecked: string | null;
    licence: string;
    /** Written permission from the author to host his unmodified archives (revocable). */
    permission?: { granted: string; scope: string; revocable: boolean };
  };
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
      for (const d of [r.buildDate, r.detectedAt, r.validatedAt, r.retiredAt]) if (d && !DATE_RE.test(d)) errors.push(`${where}: bad date ${d}`);
      for (const f of [r.archive, r.binary]) {
        if (!SHA256_RE.test(f.sha256)) errors.push(`${where}: bad sha256 for ${f.name}`);
        if (!(f.size > 0)) errors.push(`${where}: bad size for ${f.name}`);
      }
      if (!/^https?:\/\//.test(r.archive.url)) errors.push(`${where}: archive url must be http(s)`);
      if (r.archive.hostedPath !== undefined && !HOSTED_PATH_RE.test(r.archive.hostedPath)) errors.push(`${where}: unsafe hostedPath`);
      if (c.distribution === "hosted" && !r.archive.hostedPath && !r.retiredAt) errors.push(`${where}: hosted distribution needs hostedPath`);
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

/**
 * The release to offer for download: the latest validated one, else the latest detected one,
 * leaving out files the author no longer serves.
 */
export function releaseToOffer(v: Variant): Release | undefined {
  const live = { ...v, releases: v.releases.filter((r) => !r.retiredAt) };
  return latestValidatedRelease(live) ?? latestRelease(live);
}

/** One announced firmware version: the builds of every variant that share a release id (the build date). */
export interface PublishedRelease {
  id: string;
  /** Latest build date among the grouped builds. */
  date: string;
  label: string;
  entries: KnownBinary[];
}

/**
 * The versions announced to users (GitHub Releases, Atom feed): for each variant, the release it offers
 * and the older ones, never a build that is only detected or newer than what the flasher offers.
 * Newest first.
 */
export function publishedReleases(c: Catalog): PublishedRelease[] {
  const groups = new Map<string, PublishedRelease>();
  for (const variant of c.variants) {
    const offered = releaseToOffer(variant);
    if (!offered) continue;
    for (const release of variant.releases) {
      if (release.status === "detected" || release.buildDate > offered.buildDate) continue;
      const g = groups.get(release.id) ?? { id: release.id, date: release.buildDate, label: release.label, entries: [] };
      if (release.buildDate > g.date) g.date = release.buildDate;
      g.entries.push({ variant, release });
      groups.set(release.id, g);
    }
  }
  return [...groups.values()].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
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


export function allBinaryNames(c: Catalog): string[] {
  return [...new Set(c.variants.flatMap((v) => [v.binaryName, ...v.releases.map((r) => r.binary.name)]))];
}
