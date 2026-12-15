#!/usr/bin/env node
/**
 * Renders docs/DOCUMENTATION.md (US English) and docs/DOCUMENTATION.fr.md (French) into a static,
 * dark-mode documentation site:
 *   public/documentation/index.html      (English)
 *   public/documentation/fr/index.html   (French)
 * Vite copies public/ into dist/, so the pages ship with the flasher.
 *
 * Markdown extras (kept small on purpose):
 *   ## Title {#anchor}         explicit, language-independent anchors
 *   > [!NOTE] / [!TIP] / [!WARNING] / [!CAUTION] / [!IMPORTANT]   admonitions
 *   ::: tiles ... :::          "I want to…" tiles, one "- icon | [Label](#anchor) | description" per line
 *   {{catalog:releases}} / {{catalog:compat}}   tables generated from firmware/catalog.json
 *   ::: if hosted ... ::: endif / ::: if user-supplied ... ::: endif
 *                              kept only when firmware/catalog.json "distribution" matches, so the docs always
 *                              describe the flasher as it is deployed (firmware fetched for you, or file you download)
 * The Markdown sources are files of this repository (trusted), not user input.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import MarkdownIt from "markdown-it";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outRoot = join(root, "public", "documentation");
const catalog = JSON.parse(readFileSync(join(root, "firmware", "catalog.json"), "utf8"));
const REPO = "https://github.com/Pierre747/ats-mini-berndt-web-flasher";

const LANGS = {
  en: {
    src: "docs/DOCUMENTATION.md",
    out: "index.html",
    htmlLang: "en-US",
    base: "../",
    title: "Documentation — ATS Mini Berndt Web Flasher",
    description: "Complete guide to the unofficial ATS Mini Berndt Web Flasher: install, backup, compatibility, troubleshooting.",
    ui: {
      skip: "Skip to content",
      flasher: "Open the flasher",
      github: "Source code on GitHub",
      theme: "Toggle light or dark theme",
      onThisPage: "On this page",
      top: "Back to top",
      menu: "Contents",
      copy: "Copy",
      copied: "Copied",
      os: "Operating system",
      footer: "Unofficial tool. Not affiliated with H. J. Berndt, AMNVOLT, Espressif or Skyworks. The firmware is the work of H. J. Berndt, all rights reserved; it is not distributed by this project. Flasher code under the MIT licence.",
      admon: { NOTE: "Note", TIP: "Tip", IMPORTANT: "Important", WARNING: "Warning", CAUTION: "Caution" },
      status: { detected: "Detected", pending_validation: "Pending validation", validated: "Validated" },
      retired: "no longer served by the author",
      hw: { "author-tested": "Tested by the author", "user-reported": "Reported working, not yet validated", validated: "Validated with this flasher", untested: "Not tested" },
      notOffered: "**not offered**",
      variant: { "no-ble": "Without Bluetooth", ble: "With Bluetooth" },
      other: "Other / unknown",
      cols: { variant: "Variant", release: "Release (author's wording)", date: "Build date", status: "Status", sha: "Binary SHA-256", size: "Size (bytes)", hardware: "Hardware" },
    },
  },
  fr: {
    src: "docs/DOCUMENTATION.fr.md",
    out: "fr/index.html",
    htmlLang: "fr",
    base: "../../",
    title: "Documentation — ATS Mini Berndt Web Flasher",
    description: "Guide complet du flasheur web non officiel ATS Mini Berndt : installation, sauvegarde, compatibilité, dépannage.",
    ui: {
      skip: "Aller au contenu",
      flasher: "Ouvrir le flasheur",
      github: "Code source sur GitHub",
      theme: "Basculer entre thème clair et sombre",
      onThisPage: "Sur cette page",
      top: "Retour en haut",
      menu: "Sommaire",
      copy: "Copier",
      copied: "Copié",
      os: "Système d'exploitation",
      footer: "Outil non officiel. Sans lien avec H. J. Berndt, AMNVOLT, Espressif ou Skyworks. Le firmware est l'œuvre de H. J. Berndt, tous droits réservés ; il n'est pas distribué par ce projet. Code du flasheur sous licence MIT.",
      admon: { NOTE: "Remarque", TIP: "Astuce", IMPORTANT: "Important", WARNING: "Attention", CAUTION: "Prudence" },
      status: { detected: "Détectée", pending_validation: "En attente de validation", validated: "Validée" },
      retired: "plus diffusée par l'auteur",
      hw: { "author-tested": "Testé par l'auteur", "user-reported": "Fonctionne d'après un retour, pas encore validé", validated: "Validé avec ce flasheur", untested: "Non testé" },
      notOffered: "**non proposé**",
      variant: { "no-ble": "Sans Bluetooth", ble: "Avec Bluetooth" },
      other: "Autre / inconnu",
      cols: { variant: "Variante", release: "Version (formulation de l'auteur)", date: "Date de compilation", status: "Statut", sha: "SHA-256 du binaire", size: "Taille (octets)", hardware: "Matériel" },
    },
  },
};

const OSES = [
  { id: "windows", label: "Windows" },
  { id: "macos", label: "macOS" },
  { id: "linux", label: "Linux" },
];

const ICONS = {
  // Minimal inline icons (Lucide-style strokes, ISC). Only what the docs use.
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  "hard-drive": '<path d="M22 12H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><path d="M6 16h.01M10 16h.01"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  radio: '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
  terminal: '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
  "life-buoy": '<circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 4.24 4.24M14.83 9.17l4.24-4.24M14.83 14.83l4.24 4.24M9.17 14.83l-4.24 4.24"/><circle cx="12" cy="12" r="4"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  bluetooth: '<path d="m7 7 10 10-5 5V2l5 5L7 17"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  list: '<path d="M3 12h.01M3 18h.01M3 6h.01M8 12h13M8 18h13M8 6h13"/>',
  plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2"/>',
  smartphone: '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01"/>',
  usb: '<circle cx="10" cy="7" r="1"/><circle cx="4" cy="20" r="1"/><path d="M4.7 19.3 19 5"/><path d="m21 3-3 1 2 2z"/><path d="M9.26 7.68 5 12l2 5"/><path d="m10 14 5 2 3.5-3.5"/><path d="m18 12 1-1 1 1-1 1z"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  lightbulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6M10 22h4"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  octagon: '<path d="M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z"/><path d="M12 8v4M12 16h.01"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  code: '<path d="m18 16 4-4-4-4M6 8l-4 4 4 4M14.5 4l-5 16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  "arrow-up": '<path d="m5 12 7-7 7 7M12 19V5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
};
const svg = (name, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ICONS.info}</svg>`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmtDate = (iso, htmlLang) => new Intl.DateTimeFormat(htmlLang, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

function catalogTables(lang) {
  const L = LANGS[lang];
  const u = L.ui;
  const rel = [
    `| ${u.cols.variant} | ${u.cols.release} | ${u.cols.date} | ${u.cols.size} | ${u.cols.status} | ${u.cols.sha} |`,
    "|---|---|---|---|---|---|",
    ...catalog.variants.flatMap((v) =>
      v.releases.map(
        (r) =>
          `| ${u.variant[v.id] ?? v.id} | ${r.label} | ${fmtDate(r.buildDate, L.htmlLang)} | ${new Intl.NumberFormat(L.htmlLang).format(r.binary.size)} | ${u.status[r.status]}${r.validatedAt ? ` (${fmtDate(r.validatedAt, L.htmlLang)})` : ""}${r.retiredAt ? ` · ${u.retired}` : ""} | \`${r.binary.sha256}\` |`,
      ),
    ),
  ].join("\n");
  const compat = [
    `| ${u.cols.hardware} | ${catalog.variants.map((v) => u.variant[v.id]).join(" | ")} |`,
    `|---|${catalog.variants.map(() => "---").join("|")}|`,
    ...catalog.hardware.map(
      (hw) => `| ${hw.id === "other" ? u.other : hw.name} | ${catalog.variants.map((v) => (hw.variants[v.id] ? u.hw[hw.variants[v.id].status] : u.notOffered)).join(" | ")} |`,
    ),
  ].join("\n");
  return { releases: rel, compat };
}

function preprocess(md, lang) {
  const t = catalogTables(lang);
  md = md.replace("{{catalog:releases}}", t.releases).replace("{{catalog:compat}}", t.compat);
  md = md.replace(/^::: if (hosted|user-supplied)\n([\s\S]*?)\n::: endif$/gm, (_, mode, body) => (mode === catalog.distribution ? body : ""));
  if (/^::: (if|endif)/m.test(md)) throw new Error("Unbalanced ::: if / ::: endif block");
  // ::: os block -> one switcher (Windows / macOS / Linux) + one panel per OS.
  // Each fence inside is tagged with its OS: ```powershell windows, ```zsh macos, ```fish linux, ```bash linux.
  md = md.replace(/^::: os\n([\s\S]*?)\n:::$/gm, (_, body) => {
    const fences = [...body.matchAll(/^```(\w+) (windows|macos|linux)\n([\s\S]*?)^```$/gm)];
    if (!fences.length) throw new Error("Empty ::: os block");
    const present = OSES.filter((o) => fences.some((f) => f[2] === o.id));
    const sw = `<div class="os-switch" role="group" aria-label="${esc(LANGS[lang].ui.os)}">${present
      .map((o) => `<button type="button" data-set-os="${o.id}">${esc(o.label)}</button>`)
      .join("")}</div>`;
    const panels = fences.map((f) => `<div class="os-panel" data-os="${f[2]}">\n\n\`\`\`${f[1]}\n${f[3]}\`\`\`\n\n</div>`);
    return `<div class="os-group">\n${sw}\n\n${panels.join("\n\n")}\n\n</div>`;
  });
  // ::: tiles block -> raw HTML grid
  md = md.replace(/^::: tiles\n([\s\S]*?)\n:::$/m, (_, body) => {
    const tiles = body
      .split("\n")
      .filter((l) => l.startsWith("- "))
      .map((l) => {
        const [iconName, link, desc] = l.slice(2).split(" | ");
        const m = link.match(/^\[(.+)\]\((#[\w-]+)\)$/);
        if (!m) throw new Error(`Bad tile line: ${l}`);
        return `<a class="tile" href="${esc(m[2])}">${svg(iconName.trim(), "tile-icon")}<span class="tile-title">${esc(m[1])}</span><span class="tile-desc">${esc(desc ?? "")}</span></a>`;
      });
    return `<div class="tiles">${tiles.join("")}</div>`;
  });
  return md;
}

function makeRenderer(lang) {
  const md = new MarkdownIt({ html: true, linkify: false, typographer: false });
  const toc = [];

  // Explicit anchors: "## Title {#id}"
  md.core.ruler.push("anchors", (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.type !== "heading_open") continue;
      const inline = tokens[i + 1];
      const m = inline.content.match(/\s*\{#([\w-]+)\}\s*$/);
      const level = Number(tok.tag.slice(1));
      let id;
      if (m) {
        id = m[1];
        inline.content = inline.content.slice(0, m.index);
        const last = inline.children[inline.children.length - 1];
        last.content = last.content.replace(/\s*\{#[\w-]+\}\s*$/, "");
      } else {
        id = inline.content.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "");
      }
      tok.attrSet("id", id);
      if (level === 2 || level === 3) toc.push({ level, id, text: inline.content });
    }
  });

  // Admonitions: "> [!NOTE]" as the first line of a blockquote
  const KIND_ICON = { NOTE: "info", TIP: "lightbulb", IMPORTANT: "star", WARNING: "alert", CAUTION: "octagon" };
  md.core.ruler.push("admonitions", (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== "blockquote_open") continue;
      const inline = tokens[i + 2];
      if (!inline || inline.type !== "inline") continue;
      const m = inline.content.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*\n?/);
      if (!m) continue;
      const kind = m[1];
      tokens[i].attrSet("class", `admonition ${kind.toLowerCase()}`);
      tokens[i].meta = { kind };
      inline.content = inline.content.slice(m[0].length);
      // drop the marker text + following softbreak from the children
      const first = inline.children.findIndex((c) => c.type === "text" && c.content.startsWith(`[!${kind}]`));
      if (first >= 0) {
        inline.children[first].content = inline.children[first].content.slice(`[!${kind}]`.length);
        if (inline.children[first].content.trim() === "") {
          inline.children.splice(first, inline.children[first + 1]?.type === "softbreak" ? 2 : 1);
        }
      }
    }
  });
  md.renderer.rules.blockquote_open = (tokens, idx, opts, env, self) => {
    const kind = tokens[idx].meta?.kind;
    if (!kind) return self.renderToken(tokens, idx, opts);
    const label = LANGS[lang].ui.admon[kind];
    return `<aside class="admonition ${kind.toLowerCase()}" role="note"><p class="admonition-title">${svg(KIND_ICON[kind])}${esc(label)}</p>\n`;
  };
  md.renderer.rules.blockquote_close = (tokens, idx, opts, env, self) => {
    // find matching open
    let depth = 0;
    for (let j = idx; j >= 0; j--) {
      if (tokens[j].type === "blockquote_close") depth++;
      if (tokens[j].type === "blockquote_open" && --depth === 0) return tokens[j].meta?.kind ? "</aside>\n" : self.renderToken(tokens, idx, opts);
    }
    return self.renderToken(tokens, idx, opts);
  };

  // Tables scroll horizontally on small screens
  md.renderer.rules.table_open = () => '<div class="table-wrap"><table>\n';
  md.renderer.rules.table_close = () => "</table></div>\n";

  // External links open in a new tab
  const linkOpen = md.renderer.rules.link_open ?? ((t, i, o, e, s) => s.renderToken(t, i, o));
  md.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
    const href = tokens[idx].attrGet("href") ?? "";
    if (/^https?:/.test(href)) {
      tokens[idx].attrSet("target", "_blank");
      tokens[idx].attrSet("rel", "noopener external");
    }
    return linkOpen(tokens, idx, opts, env, self);
  };

  // Code blocks with a language label and a copy button
  md.renderer.rules.fence = (tokens, idx) => {
    const tok = tokens[idx];
    const info = tok.info.trim().split(/\s+/)[0] || "text";
    return `<div class="code"><div class="code-bar"><span>${esc(info)}</span><button type="button" class="copy" data-copy>${esc(LANGS[lang].ui.copy)}</button></div><pre><code class="lang-${esc(info)}">${esc(tok.content)}</code></pre></div>\n`;
  };

  return { md, toc };
}

function buildToc(toc) {
  const groups = [];
  for (const e of toc) {
    if (e.level === 2) groups.push({ ...e, children: [] });
    else groups.at(-1)?.children.push(e);
  }
  return groups
    .map(
      (g) =>
        `<li><a href="#${g.id}">${esc(g.text)}</a>${g.children.length ? `<ul>${g.children.map((c) => `<li><a href="#${c.id}">${esc(c.text)}</a></li>`).join("")}</ul>` : ""}</li>`,
    )
    .join("");
}

function page(lang, bodyHtml, tocHtml, h1) {
  const L = LANGS[lang];
  const u = L.ui;
  const b = L.base; // path back to the site root
  const docsRoot = lang === "en" ? "./" : "../";
  return `<!doctype html>
<html lang="${L.htmlLang}" data-theme="dark" data-doc-lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark light">
<meta name="referrer" content="no-referrer">
<meta name="description" content="${esc(L.description)}">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'">
<title>${esc(L.title)}</title>
<link rel="icon" href="${b}favicon.svg" type="image/svg+xml">
<link rel="alternate" hreflang="en-US" href="${docsRoot}">
<link rel="alternate" hreflang="fr" href="${docsRoot}fr/">
<link rel="stylesheet" href="${docsRoot}docs.css">
<script src="${docsRoot}docs.js" defer></script>
</head>
<body>
<a class="skip" href="#content">${esc(u.skip)}</a>
<header class="topbar">
  <button class="icon-btn menu-btn" type="button" aria-controls="sidebar" aria-expanded="false" aria-label="${esc(u.menu)}">${svg("menu")}</button>
  <a class="brand" href="${b}"><img src="${b}logo.svg" alt="" width="30" height="30"><span>ATS Mini <b>Berndt</b> Flasher</span></a>
  <nav class="topnav" aria-label="Main">
    <a class="cta" href="${b}">${svg("zap")}<span>${esc(u.flasher)}</span></a>
    <a href="${REPO}" target="_blank" rel="noopener" aria-label="${esc(u.github)}" title="${esc(u.github)}">${svg("code")}</a>
    <span class="langs"><a href="${docsRoot}" hreflang="en-US" data-set-lang="en"${lang === "en" ? ' aria-current="page"' : ""}>EN</a><a href="${docsRoot}fr/" hreflang="fr" data-set-lang="fr"${lang === "fr" ? ' aria-current="page"' : ""}>FR</a></span>
    <button class="icon-btn theme-toggle" type="button" aria-label="${esc(u.theme)}" title="${esc(u.theme)}">${svg("sun")}</button>
  </nav>
</header>
<div class="layout">
  <nav id="sidebar" class="sidebar" aria-label="${esc(u.onThisPage)}">
    <p class="sidebar-title">${esc(u.onThisPage)}</p>
    <ul>${tocHtml}</ul>
  </nav>
  <main id="content" class="content">
    <h1>${h1}</h1>
${bodyHtml}
  </main>
</div>
<a class="to-top" href="#content" aria-label="${esc(u.top)}" title="${esc(u.top)}">${svg("arrow-up")}</a>
<footer class="footer">
  <p>${esc(u.footer)}</p>
  <p class="signature">Made with passion by Sam &amp; Pierrot.</p>
</footer>
<template id="i18n" data-copied="${esc(u.copied)}" data-copy="${esc(u.copy)}"></template>
</body>
</html>
`;
}

mkdirSync(join(outRoot, "fr"), { recursive: true });
mkdirSync(join(outRoot, "img"), { recursive: true });
for (const lang of Object.keys(LANGS)) {
  const L = LANGS[lang];
  let src = readFileSync(join(root, L.src), "utf8");
  // First "# " heading becomes the page title
  const h1m = src.match(/^# (.+)$/m);
  const h1 = h1m ? esc(h1m[1]) : "Documentation";
  if (h1m) src = src.replace(h1m[0], "");
  src = preprocess(src, lang);
  const { md, toc } = makeRenderer(lang);
  let html = md.render(src);
  // Images in the Markdown point to assets/…: served from documentation/img/
  html = html.replace(/src="assets\//g, `src="${lang === "en" ? "./" : "../"}img/`);
  writeFileSync(join(outRoot, L.out), page(lang, html, buildToc(toc), h1));
}
copyFileSync(join(root, "scripts", "docs", "docs.css"), join(outRoot, "docs.css"));
copyFileSync(join(root, "scripts", "docs", "docs.js"), join(outRoot, "docs.js"));
for (const f of readdirSync(join(root, "docs", "assets"))) {
  if (/\.(webp|png|svg|gif)$/.test(f)) copyFileSync(join(root, "docs", "assets", f), join(outRoot, "img", f));
}
console.log("Documentation written to public/documentation/ (en, fr)");
