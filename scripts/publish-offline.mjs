#!/usr/bin/env node
/**
 * Attaches the offline files (dist-kit/: the single-file kit and its .sha256; dist-apk/: the
 * Android app, its .sha256 and a .txt with the commit and the signing certificate's SHA-256) to the
 * GitHub Release of the newest firmware offered by the flasher, replacing older copies with the same name.
 * The download links of the docs use .../releases/latest/download/<name>, so they always get these files.
 *
 * Run by .github/workflows/firmware-releases.yml after the release notes are published.
 * `--dry-run` lists what would be uploaded, without any network access.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { module: announce } = await runnerImport(join(root, "src/firmware/announce.ts"));
const { module: cat } = await runnerImport(join(root, "src/firmware/catalog.ts"));

const notes = announce.releaseNotes(cat.catalog, announce.DEFAULT_SITE_URL);
const tag = notes.at(-1)?.tag;
if (!tag) throw new Error("no firmware release to attach the offline files to");

const dirs = ["dist-kit", "dist-apk"].map((d) => join(root, d)).filter(existsSync);
const files = dirs.flatMap((d) => readdirSync(d).map((f) => join(d, f))).filter((f) => /\.(html|apk|sha256|txt)$/.test(f));
if (!files.length) throw new Error("nothing to publish: run npm run kit first");

if (process.argv.includes("--dry-run")) {
  console.log(`[offline] would attach to ${tag}:\n  ${files.map((f) => basename(f)).join("\n  ")}`);
  process.exit(0);
}

const { GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env;
if (!GITHUB_TOKEN || !GITHUB_REPOSITORY) throw new Error("GITHUB_TOKEN and GITHUB_REPOSITORY are required (or use --dry-run)");
const headers = { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
const api = async (method, url, body, type) => {
  const res = await fetch(url.startsWith("https://") ? url : `https://api.github.com/repos/${GITHUB_REPOSITORY}${url}`, {
    method,
    headers: { ...headers, ...(type ? { "Content-Type": type } : {}) },
    body,
  });
  if (!res.ok) throw new Error(`${method} ${url}: HTTP ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
};

const release = await api("GET", `/releases/tags/${encodeURIComponent(tag)}`);
for (const file of files) {
  const name = basename(file);
  const old = release.assets.find((a) => a.name === name);
  if (old) await api("DELETE", `/releases/assets/${old.id}`);
  const type = name.endsWith(".apk") ? "application/vnd.android.package-archive" : name.endsWith(".html") ? "text/html" : "text/plain";
  const uploadUrl = `https://uploads.github.com/repos/${GITHUB_REPOSITORY}/releases/${release.id}/assets?name=${encodeURIComponent(name)}`;
  await api("POST", uploadUrl, readFileSync(file), type);
  console.log(`[offline] ${old ? "replaced" : "attached"} ${name} on ${tag}`);
}
