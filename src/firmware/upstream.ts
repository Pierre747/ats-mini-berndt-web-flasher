/**
 * Watching the author's page for new builds (run daily by .github/workflows/watch-upstream.yml through
 * scripts/watch-upstream.mjs). Pure functions only, so that they are tested without any network.
 *
 * Policy (see docs, "Update monitoring"):
 * - a new archive is downloaded in memory, unpacked and checked like in the browser (ZIP limits, ESP32-S3
 *   merged image, bootloader, partition table, application); it is never written to the repository;
 * - it is added to the catalogue as "pending_validation" in a pull request: nothing changes on the site
 *   before a human merges it;
 * - a catalogued file that the author no longer serves (same link, other bytes) is marked "retired":
 *   it stays known by its hash but is no longer fetched nor offered;
 * - the watcher never deletes anything and never touches the other variant.
 */
import { extractFirmwareBinary } from "./archive";
import { analyseMergedImage, sha256Hex } from "./image";
import { allBinaryNames, type Catalog, type Release } from "./catalog";

/* ---------------- the author's page ---------------- */

const decodeEntities = (s: string): string =>
  s.replace(/&amp;/gi, "&").replace(/&#38;/g, "&").replace(/&quot;/gi, '"').replace(/&#39;/g, "'");

/** Download links of the author's builds are ZIPs on his server or on Dropbox. */
export function looksLikeArchiveLink(url: string): boolean {
  try {
    const u = new URL(url);
    return /\.zip$/i.test(u.pathname) || (/(^|\.)dropbox\.com$/i.test(u.hostname) && /\.zip/i.test(u.pathname));
  } catch {
    return false;
  }
}

/** Dropbox share links must end with dl=1 to return the file instead of a preview page. */
export function normaliseArchiveUrl(url: string): string {
  const u = new URL(url);
  if (/(^|\.)dropbox\.com$/i.test(u.hostname)) u.searchParams.set("dl", "1");
  return u.toString();
}

/**
 * The first archive link that follows the anchor `name="…"` or `id="…"` on the page, within `window`
 * characters, resolved against the page URL. Null if the anchor or the link cannot be found.
 */
export function findAnchoredArchiveLink(html: string, pageUrl: string, anchor: string, window = 6000): string | null {
  const esc = anchor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const at = new RegExp(`\\b(?:name|id)\\s*=\\s*(["']?)${esc}\\1(?=[\\s>/])`, "i").exec(html);
  if (!at) return null;
  const slice = html.slice(at.index, at.index + window);
  const hrefRe = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  for (let m = hrefRe.exec(slice); m; m = hrefRe.exec(slice)) {
    const raw = decodeEntities((m[1] ?? m[2] ?? m[3] ?? "").trim());
    let abs: string;
    try {
      abs = new URL(raw, pageUrl).toString();
    } catch {
      continue;
    }
    if (looksLikeArchiveLink(abs)) return normaliseArchiveUrl(abs);
  }
  return null;
}

/* ---------------- archives ---------------- */

/**
 * Modification date ("YYYY-MM-DD") of a ZIP entry, read from the central directory (DOS date).
 * Used as the build date of a new archive. Null if not found or implausible.
 */
export function zipEntryDate(zip: Uint8Array, baseName: string): string | null {
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - 0xffff); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= zip.length; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) return null;
    const date = dv.getUint16(p + 14, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const name = dec.decode(zip.subarray(p + 46, p + 46 + nameLen));
    if ((name.split("/").pop() ?? name).toLowerCase() === baseName.toLowerCase()) {
      const y = (date >> 9) + 1980;
      const m = (date >> 5) & 15;
      const d = date & 31;
      if (y < 2020 || m < 1 || m > 12 || d < 1) return null;
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

export interface InspectedArchive {
  archive: { size: number; sha256: string };
  binary: { name: string; size: number; sha256: string };
  /** From the binary's date inside the ZIP, else null. */
  buildDate: string | null;
}

/** Same checks as in the browser. Throws ArchiveError / ImageError when the file is not acceptable. */
export async function inspectArchive(zip: Uint8Array, c: Catalog): Promise<InspectedArchive> {
  const extracted = extractFirmwareBinary(zip, allBinaryNames(c));
  const report = await analyseMergedImage(extracted.data);
  return {
    archive: { size: zip.length, sha256: await sha256Hex(zip) },
    binary: { name: extracted.name, size: extracted.data.length, sha256: report.sha256 },
    buildDate: zipEntryDate(zip, extracted.name),
  };
}

/* ---------------- catalogue changes ---------------- */

export interface DetectedBuild {
  variantId: string;
  url: string;
  archiveName: string;
  found: InspectedArchive;
}

/** Adds a new build to a variant (status "pending_validation"); returns the new release. */
export function addDetectedRelease(c: Catalog, b: DetectedBuild, today: string): Release {
  const v = c.variants.find((x) => x.id === b.variantId);
  if (!v) throw new Error(`unknown variant ${b.variantId}`);
  const buildDate = b.found.buildDate && b.found.buildDate <= today ? b.found.buildDate : today;
  // The id is the build date, so builds of both variants published the same day make one announcement.
  let id = buildDate;
  for (let n = 2; v.releases.some((r) => r.id === id); n++) id = `${buildDate}-${n}`;
  const release: Release = {
    id,
    label: `New build (${b.archiveName})`,
    buildDate,
    detectedAt: today,
    validatedAt: null,
    status: "pending_validation",
    archive: {
      name: b.archiveName,
      url: b.url,
      size: b.found.archive.size,
      sha256: b.found.archive.sha256,
      ...(c.distribution === "hosted" ? { hostedPath: `${id}/${b.archiveName}` } : {}),
    },
    binary: { ...b.found.binary },
    changelog: `Detected automatically on ${today}. See the author's page, section "latest", for what changed.`,
  };
  v.releases.unshift(release);
  return release;
}

/** Marks a release as no longer served by the author. */
export function retireRelease(c: Catalog, variantId: string, releaseId: string, today: string): void {
  const r = c.variants.find((v) => v.id === variantId)?.releases.find((x) => x.id === releaseId);
  if (r && !r.retiredAt) r.retiredAt = today;
}

/**
 * The author re-published the same firmware in a different ZIP (same binary, other archive bytes):
 * not a new version, only the archive's size and hash change so that the site can fetch it again.
 */
export function updateRepackagedArchive(r: Release, found: InspectedArchive, url: string): void {
  r.archive.size = found.archive.size;
  r.archive.sha256 = found.archive.sha256;
  r.archive.url = url;
}

/** Archive file name from a download URL ("targetTinySA.zip"), falling back to the variant's usual name. */
export function archiveNameFromUrl(url: string, fallback: string): string {
  try {
    const last = decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
    return /^[A-Za-z0-9_.-]+\.zip$/i.test(last) ? last : fallback;
  } catch {
    return fallback;
  }
}
