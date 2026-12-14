#!/usr/bin/env node
/**
 * Writes public/releases.atom, the Atom feed of firmware versions offered by the flasher
 * (generated from firmware/catalog.json by src/firmware/announce.ts). Part of `npm run build`.
 * The site URL comes from Netlify's URL variable, else SITE_URL, else the default Netlify address.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { module: announce } = await runnerImport(join(root, "src/firmware/announce.ts"));
const { module: cat } = await runnerImport(join(root, "src/firmware/catalog.ts"));

const site = process.env.SITE_URL ?? process.env.URL ?? announce.DEFAULT_SITE_URL;
const out = join(root, "public", announce.FEED_PATH);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, announce.atomFeed(cat.catalog, site));
console.log(`[feed] ${announce.FEED_PATH}: ${cat.publishedReleases(cat.catalog).length} version(s), site ${site}`);
