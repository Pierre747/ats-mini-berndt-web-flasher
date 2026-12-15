/**
 * Texts that announce a new firmware version outside the flasher: the Atom feed served by the site
 * (scripts/build-feed.mjs) and the GitHub Releases of this repository (scripts/publish-releases.mjs).
 * Both are generated from firmware/catalog.json, so they always say what the flasher really offers.
 *
 * No firmware file is ever attached on its own: the author's files are only served by the flasher, or embedded
 * unmodified in the offline kit and the Android app, with his permission. Those two are attached to the newest
 * release (scripts/publish-offline.mjs), so its notes say how to install and use them.
 */
import { publishedReleases, type Catalog, type PublishedRelease } from "./catalog";

export const DEFAULT_SITE_URL = "https://ats-mini-berndt-web-flasher.netlify.app/";
export const FEED_PATH = "releases.atom";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** "2026-11-19" → "19 Nov 2026" (fixed format, no locale data needed in CI). */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
function dateFr(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d === 1 ? "1er" : d} ${MOIS[m - 1]} ${y}`;
}

export function withSlash(url: string): string {
  return url.endsWith("/") ? url : `${url}/`;
}

export const releaseTag = (r: PublishedRelease): string => `firmware-${r.id}`;

const VARIANT_EN: Record<string, string> = { "no-ble": "Without Bluetooth", ble: "With Bluetooth" };
const VARIANT_FR: Record<string, string> = { "no-ble": "Sans Bluetooth", ble: "Avec Bluetooth" };

function variantList(r: PublishedRelease, names: Record<string, string>): string {
  return r.entries.map((e) => names[e.variant.id] ?? e.variant.name).join(" + ");
}

/* ---------------- GitHub Release ---------------- */

export interface ReleaseNote {
  tag: string;
  name: string;
  body: string;
}

/** Notes for the newest release, which carries the offline kit and the Android app. */
function offlineFiles(site: string): string[] {
  return [
    "**Without internet**, files attached below (the author's firmware is inside, unmodified, with his permission):",
    "",
    `- 📱 \`ats-mini-berndt-flasher.apk\`: the Android app, fully offline. [How to install and use it](${site}documentation/#android-app) · [en français](${site}documentation/fr/#android-app)`,
    `- 💾 \`ats-mini-berndt-flasher-offline.html\`: the one-file kit for a computer (Chrome/Edge). [How to use it](${site}documentation/#offline-kit) · [en français](${site}documentation/fr/#offline-kit)`,
    "",
    "Each file comes with its `.sha256`; the `.apk.txt` gives the app's version, commit and signing certificate.",
    "",
  ];
}

export function releaseNote(c: Catalog, r: PublishedRelease, siteUrl = DEFAULT_SITE_URL, withOffline = false): ReleaseNote {
  const site = withSlash(siteUrl);
  const rows = r.entries.map(
    ({ variant, release }) =>
      `| ${VARIANT_EN[variant.id] ?? variant.name} | ${release.label} | ${longDate(release.buildDate)} | \`${release.binary.name}\` | \`${release.binary.sha256}\` |`,
  );
  const changes = [...new Set(r.entries.map((e) => e.release.changelog).filter(Boolean))].map((l) => `- ${l}`);
  const body = [
    `New firmware by **${c.upstream.author}** for the ATS Mini: ${variantList(r, VARIANT_EN)}, build of ${longDate(r.date)}.`,
    "",
    `**[Flash it from your browser](${site})** · [Author's page](${c.upstream.pageUrl}) · [Documentation](${site}documentation/)`,
    "",
    "| Build | Version | Date | Binary | SHA-256 |",
    "|---|---|---|---|---|",
    ...rows,
    "",
    ...(changes.length ? ["**What's new** (see the author's page for details)", "", ...changes, ""] : []),
    ...(withOffline ? offlineFiles(site) : []),
    `> 🇫🇷 Nouvelle version du firmware de ${c.upstream.author} (${variantList(r, VARIANT_FR)}, version du ${dateFr(r.date)}). [Installez-la depuis votre navigateur](${site}) · [Documentation](${site}documentation/fr/)`,
    "",
    "<sub>The author's firmware files are never attached on their own: they are served only by the flasher, or embedded unmodified in the offline kit and the Android app, with his permission, and checked by size and SHA-256 before use. This repository is not affiliated with the author.</sub>",
  ].join("\n");
  return { tag: releaseTag(r), name: `Firmware ${longDate(r.date)} · ${r.label}`, body };
}

/** Oldest first, so that the newest one is created last and becomes "Latest". */
export function releaseNotes(c: Catalog, siteUrl = DEFAULT_SITE_URL): ReleaseNote[] {
  const all = publishedReleases(c).reverse();
  return all.map((r, i) => releaseNote(c, r, siteUrl, i === all.length - 1));
}

/* ---------------- Atom feed ---------------- */

const xml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function atomFeed(c: Catalog, siteUrl = DEFAULT_SITE_URL): string {
  const site = withSlash(siteUrl);
  const host = new URL(site).hostname;
  const releases = publishedReleases(c);
  const updated = `${releases[0]?.date ?? c.upstream.permission?.granted ?? "2026-12-14"}T00:00:00Z`;
  const entries = releases.map((r) => {
    const items = r.entries
      .map(({ variant, release }) => `<li><b>${xml(VARIANT_EN[variant.id] ?? variant.name)}</b>: ${xml(release.label)} (${xml(release.binary.name)})</li>`)
      .join("");
    const notes = [...new Set(r.entries.map((e) => e.release.changelog).filter(Boolean))].map((l) => `<p>${xml(l)}</p>`).join("");
    const html = `<p>New firmware by ${xml(c.upstream.author)}, build of ${longDate(r.date)}.</p><ul>${items}</ul>${notes}<p><a href="${xml(site)}">Flash it from your browser</a></p>`;
    return [
      "  <entry>",
      `    <id>tag:${host},2026:firmware/${xml(r.id)}</id>`,
      `    <title>${xml(`Firmware ${longDate(r.date)} · ${r.label}`)}</title>`,
      `    <updated>${r.date}T00:00:00Z</updated>`,
      `    <link rel="alternate" type="text/html" href="${xml(site)}"/>`,
      `    <summary>${xml(`${variantList(r, VARIANT_EN)} · ${r.label}`)}</summary>`,
      `    <content type="html">${xml(html)}</content>`,
      "  </entry>",
    ].join("\n");
  });
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <id>tag:${host},2026:firmware</id>`,
    "  <title>ATS Mini · H. J. Berndt firmware releases</title>",
    "  <subtitle>New builds offered by the ATS Mini Berndt web flasher</subtitle>",
    `  <link rel="self" type="application/atom+xml" href="${xml(site + FEED_PATH)}"/>`,
    `  <link rel="alternate" type="text/html" href="${xml(site)}"/>`,
    `  <icon>${xml(site)}favicon.svg</icon>`,
    `  <author><name>Sam &amp; Pierrot</name></author>`,
    `  <updated>${updated}</updated>`,
    ...entries,
    "</feed>",
    "",
  ].join("\n");
}
