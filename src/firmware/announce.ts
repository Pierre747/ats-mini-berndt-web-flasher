/**
 * Texts that announce a new firmware version outside the flasher: the Atom feed served by the site
 * (scripts/build-feed.mjs) and the GitHub Releases of this repository (scripts/publish-releases.mjs).
 * Both are generated from firmware/catalog.json, so they always say what the flasher really offers.
 *
 * No firmware file is ever attached on its own: the author's files are only served by the flasher, or embedded
 * unmodified in the offline kit and the Android app, with his permission. Those two get a release of their own for
 * every new build of the app (tag app-r<version code>, scripts/publish-offline.mjs), so that Obtainium and the
 * "latest" download links always see the newest app, even when the firmware has not changed.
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

/** The files of an app release, with how to install and use them. */
function offlineFiles(site: string): string[] {
  return [
    "**Files attached below** (the author's firmware is inside, unmodified, with his permission):",
    "",
    `- 📱 \`ats-mini-berndt-flasher.apk\`: the Android app, fully offline. [How to install and use it](${site}documentation/#android-app) · [en français](${site}documentation/fr/#android-app)`,
    `- 💾 \`ats-mini-berndt-flasher-offline.html\`: the one-file kit for a computer (Chrome/Edge). [How to use it](${site}documentation/#offline-kit) · [en français](${site}documentation/fr/#offline-kit)`,
    "",
    "Each file comes with its `.sha256`; the `.apk.txt` gives the app's version, commit and signing certificate.",
    "",
  ];
}

/** The newest firmware release points to the app releases, which carry the Android app and the offline kit. */
function offlinePointer(site: string): string[] {
  return [
    `**Without internet**: the [Android app](${site}documentation/#android-app) and the [one-file kit](${site}documentation/#offline-kit) carry this firmware. They are published as their own releases, named **Android app & offline kit**, one per new build of the app; the newest one is this repository's latest release.`,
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
    ...(withOffline ? offlinePointer(site) : []),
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

/* ---------------- Android app and offline kit ---------------- */

export const appReleaseTag = (versionCode: number): string => `app-r${versionCode}`;

/**
 * One tap adds the app to Obtainium, already set up: only the app releases (title "Android app & offline kit · r…"),
 * only our APK, an older app release if the newest release is a firmware one, and no version matching (the tag is
 * app-r<version code>, the app's version name 0.1.0-r<version code>). A bare obtainium:// link on purpose: Obtainium's
 * redirect page carries analytics and ads, and this project sends nobody to a tracker. The docs (EN/FR) carry it,
 * behind the official "Get it on Obtainium" badge; GitHub strips such links, so release notes point to the docs.
 */
export const OBTAINIUM_APP = {
  id: "io.github.pierre747.atsflasher",
  url: "https://github.com/Pierre747/ats-mini-berndt-web-flasher",
  author: "Pierre747",
  name: "ATS Mini Berndt Flasher",
  additionalSettings: JSON.stringify({
    includePrereleases: false,
    fallbackToOlderReleases: true,
    filterReleaseTitlesByRegEx: "^Android app",
    apkFilterRegEx: "ats-mini-berndt-flasher\\.apk$",
    versionDetection: false,
  }),
};
export const OBTAINIUM_ADD_URL = `obtainium://app/${encodeURIComponent(JSON.stringify(OBTAINIUM_APP))}`;

/**
 * One release per build of the Android app (and of the offline kit built with it), so that each new build has its own
 * tag: Obtainium compares tags, and a file replaced inside an existing release would go unnoticed.
 */
export function appReleaseNote(c: Catalog, versionName: string, versionCode: number, commit: string, siteUrl = DEFAULT_SITE_URL): ReleaseNote {
  const site = withSlash(siteUrl);
  const fw = publishedReleases(c)[0];
  const inside = fw ? `${variantList(fw, VARIANT_EN)}, ${fw.label}, build of ${longDate(fw.date)}` : "the author's current builds";
  const insideFr = fw ? `${variantList(fw, VARIANT_FR)}, version du ${dateFr(fw.date)}` : "les versions actuelles de l'auteur";
  const body = [
    `The flasher as an **Android app** and as a **one-file kit**, both working with no network at all. Version \`${versionName}\` (version code ${versionCode}), built from commit \`${commit.slice(0, 12)}\`.`,
    "",
    `Firmware inside: ${inside}.`,
    "",
    ...offlineFiles(site),
    `**[Add to Obtainium in one tap](${site}documentation/#android-app-updates)** (open on the phone): you then get each new version of the app in one tap.`,
    "",
    `> 🇫🇷 Le flasheur en **appli Android** et en **kit en un fichier**, sans aucun réseau. Firmware inclus : ${insideFr}. [Installer l'appli](${site}documentation/fr/#android-app) · [Le kit](${site}documentation/fr/#offline-kit) · [Ajouter à Obtainium en un geste](${site}documentation/fr/#android-app-updates)`,
  ].join("\n");
  return { tag: appReleaseTag(versionCode), name: `Android app & offline kit · r${versionCode}`, body };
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
