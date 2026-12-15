#!/usr/bin/env node
/**
 * Publishes the offline files (dist-kit/: the single-file kit and its .sha256; dist-apk/: the Android app,
 * its .sha256 and a .txt with the commit and the signing certificate's SHA-256) as a release of their own,
 * tagged app-r<version code> (the number of commits, as in the APK), created last so it becomes "Latest".
 * Each new build of the app thus gets a new tag, which is what Obtainium watches; the download links of the
 * docs use .../releases/latest/download/<name>, so they always get the newest files. Re-running the
 * workflow for the same commit replaces the files of that release.
 *
 * Run by .github/workflows/firmware-releases.yml after the release notes are published.
 * `--dry-run` lists what would be uploaded, without any network access.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { module: announce } = await runnerImport(join(root, "src/firmware/announce.ts"));
const { module: cat } = await runnerImport(join(root, "src/firmware/catalog.ts"));

const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const versionCode = Number(git("rev-list", "--count", "HEAD"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const commit = process.env.GITHUB_SHA || git("rev-parse", "HEAD");
const note = announce.appReleaseNote(cat.catalog, `${pkg.version}-r${versionCode}`, versionCode, commit, announce.DEFAULT_SITE_URL);
const tag = note.tag;

const dirs = ["dist-kit", "dist-apk"].map((d) => join(root, d)).filter(existsSync);
const files = dirs.flatMap((d) => readdirSync(d).map((f) => join(d, f))).filter((f) => /\.(html|apk|sha256|txt)$/.test(f));
if (!files.length) throw new Error("nothing to publish: run npm run kit first");

if (process.argv.includes("--dry-run")) {
  console.log(`[offline] would publish ${tag} · ${note.name}:\n  ${files.map((f) => basename(f)).join("\n  ")}\n\n${note.body}`);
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
  if (res.status === 404 && method === "GET") return null;
  if (!res.ok) throw new Error(`${method} ${url}: HTTP ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
};
const json = (o) => JSON.stringify(o);

let release = await api("GET", `/releases/tags/${encodeURIComponent(tag)}`);
if (!release) {
  release = await api("POST", "/releases", json({ tag_name: tag, target_commitish: commit, name: note.name, body: note.body, make_latest: "true" }), "application/json");
  console.log(`[offline] created ${tag}`);
} else {
  release = await api("PATCH", `/releases/${release.id}`, json({ name: note.name, body: note.body, make_latest: "true" }), "application/json");
  console.log(`[offline] updated ${tag}`);
}
for (const file of files) {
  const name = basename(file);
  const old = release.assets.find((a) => a.name === name);
  if (old) await api("DELETE", `/releases/assets/${old.id}`);
  const type = name.endsWith(".apk") ? "application/vnd.android.package-archive" : name.endsWith(".html") ? "text/html" : "text/plain";
  const uploadUrl = `https://uploads.github.com/repos/${GITHUB_REPOSITORY}/releases/${release.id}/assets?name=${encodeURIComponent(name)}`;
  await api("POST", uploadUrl, readFileSync(file), type);
  console.log(`[offline] ${old ? "replaced" : "attached"} ${name} on ${tag}`);
}

// Until 2026-12-15 these files were attached to the newest firmware release and replaced in place, which Obtainium
// could not see. Remove those old copies so the firmware releases carry no file and nobody installs a stale app.
for (const n of announce.releaseNotes(cat.catalog, announce.DEFAULT_SITE_URL)) {
  const fw = await api("GET", `/releases/tags/${encodeURIComponent(n.tag)}`);
  for (const a of fw?.assets ?? []) {
    if (!/\.(html|apk|sha256|txt)$/.test(a.name)) continue;
    await api("DELETE", `/releases/assets/${a.id}`);
    console.log(`[offline] removed old ${a.name} from ${n.tag}`);
  }
}
