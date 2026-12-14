#!/usr/bin/env node
/**
 * Creates (or updates the notes of) one GitHub Release per firmware version offered by the flasher,
 * so that people who "Watch > Custom > Releases" this repository get notified by GitHub.
 * Run by .github/workflows/firmware-releases.yml after a change of firmware/catalog.json on main.
 *
 * Notes only: no firmware file is ever attached (the author's files are served by the flasher only).
 * `--dry-run` prints what would be published, without any network access.
 */
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { module: announce } = await runnerImport(join(root, "src/firmware/announce.ts"));
const { module: cat } = await runnerImport(join(root, "src/firmware/catalog.ts"));

const site = process.env.SITE_URL || announce.DEFAULT_SITE_URL;
const notes = announce.releaseNotes(cat.catalog, site);
const dryRun = process.argv.includes("--dry-run");

if (dryRun) {
  for (const n of notes) console.log(`=== ${n.tag} · ${n.name}\n${n.body}\n`);
  process.exit(0);
}

const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_SHA } = process.env;
if (!GITHUB_TOKEN || !GITHUB_REPOSITORY) throw new Error("GITHUB_TOKEN and GITHUB_REPOSITORY are required (or use --dry-run)");
const api = async (method, path, body) => {
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 404 && method === "GET") return null;
  if (!res.ok) throw new Error(`${method} ${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
};

notes.forEach((n, i) => (n.latest = i === notes.length - 1));
for (const n of notes) {
  const existing = await api("GET", `/releases/tags/${encodeURIComponent(n.tag)}`);
  if (!existing) {
    await api("POST", "/releases", {
      tag_name: n.tag,
      target_commitish: GITHUB_SHA,
      name: n.name,
      body: n.body,
      make_latest: n.latest ? "true" : "false",
    });
    console.log(`[releases] created ${n.tag}`);
  } else if (existing.name !== n.name || existing.body !== n.body) {
    await api("PATCH", `/releases/${existing.id}`, { name: n.name, body: n.body });
    console.log(`[releases] notes updated ${n.tag}`);
  } else {
    console.log(`[releases] unchanged ${n.tag}`);
  }
}
