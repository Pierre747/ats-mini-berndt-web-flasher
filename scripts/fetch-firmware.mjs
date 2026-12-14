#!/usr/bin/env node
/**
 * Puts the author's archives in public/firmware/ for hosted mode, WITHOUT keeping them in Git.
 *
 * H. J. Berndt allowed this flasher to serve his files (email of 2026-12-14, until revoked). To honour a
 * revocation, the binaries are not stored in the repository: the deploy build downloads each catalogued
 * archive from the author's own link and keeps it only if its size and SHA-256 match the catalogue exactly.
 *
 * - Netlify build (NETLIFY=true) or FETCH_FIRMWARE=required: any missing or mismatching file fails the build,
 *   so an unverified file is never deployed (Netlify keeps the previous deploy online).
 * - Elsewhere (local dev, CI without network): problems are only reported; the flasher then shows its
 *   "use my own file" path.
 * - FETCH_FIRMWARE=skip: do nothing.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "firmware");
const catalog = JSON.parse(readFileSync(join(root, "firmware", "catalog.json"), "utf8"));
const mode = process.env.FETCH_FIRMWARE ?? (process.env.NETLIFY === "true" ? "required" : "optional");

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

async function download(url) {
  const res = await fetch(url, { redirect: "follow", headers: { "User-Agent": "ats-mini-berndt-web-flasher build" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  if (mode === "skip") return console.log("[firmware] skipped (FETCH_FIRMWARE=skip)");
  if (catalog.distribution !== "hosted") return console.log("[firmware] catalogue is not in hosted mode: nothing to fetch");
  const problems = [];
  for (const v of catalog.variants) {
    for (const r of v.releases) {
      const { hostedPath, url, size, sha256: want } = r.archive;
      // Retired: the author no longer serves this exact file (src/firmware/upstream.ts); it is not offered either.
      if (!hostedPath || r.retiredAt) continue;
      const dest = resolve(outDir, hostedPath);
      if (!dest.startsWith(outDir + sep)) throw new Error(`unsafe hostedPath ${hostedPath}`);
      if (existsSync(dest)) {
        const have = readFileSync(dest);
        if (have.length === size && sha256(have) === want) {
          console.log(`[firmware] ok (cached) ${hostedPath}`);
          continue;
        }
      }
      try {
        const buf = await download(url);
        if (buf.length !== size) throw new Error(`size ${buf.length}, expected ${size}`);
        const got = sha256(buf);
        if (got !== want) throw new Error(`SHA-256 ${got}, expected ${want}`);
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(`${dest}.part`, buf);
        renameSync(`${dest}.part`, dest);
        console.log(`[firmware] ok (downloaded, verified) ${hostedPath}`);
      } catch (e) {
        problems.push(`${v.id}/${r.id} from ${url}: ${e.message}`);
      }
    }
  }
  if (!problems.length) return;
  for (const p of problems) console.error(`[firmware] NOT AVAILABLE ${p}`);
  if (mode === "required") {
    console.error("[firmware] Refusing to deploy without verified firmware. If the author published a new build, update firmware/catalog.json.");
    process.exit(1);
  }
}

await main();
