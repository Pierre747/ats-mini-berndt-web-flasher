#!/usr/bin/env node
/**
 * Daily check of H. J. Berndt's page for new builds (.github/workflows/watch-upstream.yml).
 *
 * For each variant: the archive link found after its anchor on the author's page, plus the links already in
 * the catalogue, are downloaded IN MEMORY and compared with the catalogue by SHA-256. A new file is checked
 * like in the browser (src/firmware/upstream.ts) and written into firmware/catalog.json as
 * "pending_validation". The workflow then opens a pull request: nothing goes live before a human merges it.
 * Archives are never written to disk, committed, cached or uploaded.
 *
 * Outputs (for the workflow, in $GITHUB_OUTPUT): changed, key, title, problems.
 * Files: $WATCH_PR_BODY (pull request text) and $WATCH_ISSUE_BODY (problems needing a human).
 * Exit code 0 unless the script itself is broken; an unreachable page is only a warning.
 */
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = process.env.WATCH_CATALOG ?? join(root, "firmware", "catalog.json");
const { module: up } = await runnerImport(join(root, "src/firmware/upstream.ts"));
const { module: cat } = await runnerImport(join(root, "src/firmware/catalog.ts"));
const { module: arc } = await runnerImport(join(root, "src/firmware/archive.ts"));

const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
const today = process.env.WATCH_TODAY ?? new Date().toISOString().slice(0, 10);
const UA = "ats-mini-berndt-web-flasher update check (+https://github.com/Pierre747/ats-mini-berndt-web-flasher)";
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

const changes = []; // human-readable lines for the pull request
const problems = []; // things a human must look at (issue)
const warnings = []; // transient, only in the job log

class HttpError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

async function get(url, maxBytes, timeoutMs) {
  const res = await fetch(url, { redirect: "follow", headers: { "User-Agent": UA }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new HttpError(res.status);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new Error(`too large (${len} bytes)`);
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.length > maxBytes) throw new Error(`too large (${buf.length} bytes)`);
  return buf;
}

/* 1. The author's page (Windows-1252). */
let html = null;
try {
  const bytes = await get(catalog.upstream.pageUrl, 4 * 1024 * 1024, 30_000);
  html = new TextDecoder(catalog.upstream.pageEncoding || "windows-1252").decode(bytes);
} catch (e) {
  warnings.push(`Author's page unreachable (${e.message}); only the catalogued links were checked.`);
}

/* 2. Every candidate link of every variant. */
const findRelease = (pred) => {
  for (const variant of catalog.variants) for (const release of variant.releases) if (pred(release)) return { variant, release };
  return null;
};

for (const v of catalog.variants) {
  const candidates = new Set();
  if (html) {
    const link = up.findAnchoredArchiveLink(html, catalog.upstream.pageUrl, v.upstreamAnchor);
    if (link) candidates.add(link);
    else problems.push(`**${v.id}**: no archive link found after the anchor \`#${v.upstreamAnchor}\` on the author's page (page layout changed?).`);
  }
  for (const r of v.releases) if (!r.retiredAt) candidates.add(r.archive.url);

  for (const url of candidates) {
    let zip;
    try {
      zip = await get(url, arc.ARCHIVE_LIMITS.maxArchiveBytes, 90_000);
    } catch (e) {
      const live = v.releases.filter((r) => !r.retiredAt && r.archive.url === url);
      if (e instanceof HttpError && (e.status === 404 || e.status === 410) && live.length) {
        problems.push(`**${v.id}**: ${url} answers ${e.message}: the author may have removed the file (release ${live.map((r) => r.id).join(", ")}). The site's deploy will fail until the catalogue is updated.`);
      } else warnings.push(`${v.id}: ${url} not downloaded (${e.message}).`);
      continue;
    }
    const hash = sha256(zip);
    // Catalogued files that this link no longer serves (the author replaced them in place).
    const replacedHere = v.releases.filter((r) => !r.retiredAt && r.archive.url === url && r.archive.sha256 !== hash);
    let kept = null;
    if (!findRelease((r) => r.archive.sha256 === hash)) {
      let found;
      try {
        found = await up.inspectArchive(zip, catalog);
      } catch (e) {
        problems.push(`**${v.id}**: new file at ${url} (SHA-256 \`${hash}\`) failed the checks: ${e.message}. Not added.`);
        continue;
      }
      const sameBinary = findRelease((r) => r.binary.sha256 === found.binary.sha256);
      if (sameBinary) {
        kept = sameBinary.release;
        up.updateRepackagedArchive(sameBinary.release, found, url);
        changes.push(`- **${sameBinary.variant.id}** · ${sameBinary.release.id}: same firmware re-packaged by the author (new ZIP, identical \`${found.binary.name}\`). Archive size/SHA-256 updated.`);
      } else {
        const archiveName = up.archiveNameFromUrl(url, v.archiveName);
        const rel = up.addDetectedRelease(catalog, { variantId: v.id, url, archiveName, found }, today);
        changes.push(
          `- **${v.id}** · new build **${rel.id}** (\`${archiveName}\` → \`${found.binary.name}\`, ${found.binary.size} bytes)` +
            `\n  - archive SHA-256 \`${found.archive.sha256}\`\n  - binary SHA-256 \`${found.binary.sha256}\`` +
            `\n  - build date ${found.buildDate ? `from the ZIP: ${found.buildDate}` : `unknown, set to today (${today})`}` +
            `\n  - checks passed: ZIP limits, ESP32-S3 merged image, bootloader, partition table, application`,
        );
      }
    }
    for (const r of replacedHere) {
      if (r === kept) continue;
      up.retireRelease(catalog, v.id, r.id, today);
      changes.push(`- **${v.id}** · ${r.id} marked retired: the author's link now serves another file. It stays known by its hash but is no longer offered.`);
    }
  }
}

/* 3. Results. */
const out = (k, val) => process.env.GITHUB_OUTPUT && appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${val}\n`);
for (const w of warnings) console.warn(`::warning::${w}`);

let proposed = false;
if (changes.length) {
  const errors = cat.validateCatalog(catalog);
  if (errors.length) {
    problems.push(`The watcher produced an inconsistent catalogue, nothing proposed:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  } else {
    writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
    const key = sha256(changes.join("\n")).slice(0, 10);
    const newIds = catalog.variants.flatMap((v) => v.releases.filter((r) => r.detectedAt === today && r.status === "pending_validation").map((r) => r.id));
    const title = newIds.length ? `New firmware detected on the author's page (${[...new Set(newIds)].join(", ")})` : "Author's files changed: catalogue update";
    const body = [
      "The daily check found a change on H. J. Berndt's page. **Nothing is live yet**: merging this pull request publishes it.",
      "",
      ...changes,
      "",
      "### What happens when you merge",
      "- The site fetches the new file from the author's link at deploy time and serves it only if its size and SHA-256 match this catalogue.",
      "- A GitHub Release and an entry in the Atom feed (`/releases.atom`) announce the new version; returning users see the small \"new version\" badge.",
      "",
      "### Before merging (FR : à faire avant de fusionner)",
      "- [ ] Optional: edit `label` and `changelog` of the new release in `firmware/catalog.json` (shown on the site, in the Release and in the feed).",
      "- [ ] Optional: test it on a radio from this pull request's Netlify deploy preview, then set `status` to `validated` and `validatedAt` to the date.",
      "- [ ] Merge.",
      "",
      "<sub>Opened automatically by `.github/workflows/watch-upstream.yml`. The tests ran before this pull request was opened. No firmware file is stored in this repository.</sub>",
    ].join("\n");
    writeFileSync(process.env.WATCH_PR_BODY ?? join(root, ".watch-pr.md"), `${body}\n`);
    proposed = true;
    out("key", key);
    out("title", title);
    console.log(`[watch] ${changes.length} change(s):\n${changes.join("\n")}`);
  }
}
out("changed", String(proposed));
if (problems.length) {
  writeFileSync(
    process.env.WATCH_ISSUE_BODY ?? join(root, ".watch-issue.md"),
    `The daily check of the author's page needs a human:\n\n${problems.map((p) => `- ${p}`).join("\n")}\n\n<sub>Opened by \`.github/workflows/watch-upstream.yml\`. Close this issue once handled; it is reopened only if a problem remains.</sub>\n`,
  );
  out("problems", "true");
  for (const p of problems) console.warn(`::warning::${p}`);
}
if (!changes.length && !problems.length) console.log(`[watch] nothing new (${today})`);
