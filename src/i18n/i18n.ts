/**
 * Minimal i18n: one flat JSON file per language in src/locales/.
 * Adding a language = adding a JSON file with the same keys and registering it below.
 */
import en from "../locales/en.json";
import fr from "../locales/fr.json";
import de from "../locales/de.json";

export const LOCALES = {
  en: { label: "English (US)", htmlLang: "en-US", messages: en as Record<string, string> },
  fr: { label: "Français", htmlLang: "fr", messages: fr as Record<string, string> },
  de: { label: "Deutsch", htmlLang: "de", messages: de as Record<string, string> },
} as const;

export type Lang = keyof typeof LOCALES;
export const DEFAULT_LANG: Lang = "en";
const STORAGE_KEY = "ats-flasher.lang";

let current: Lang = DEFAULT_LANG;
const listeners = new Set<(lang: Lang) => void>();

export function isLang(x: unknown): x is Lang {
  return typeof x === "string" && x in LOCALES;
}

/** English US is the default; a saved choice or ?lang= overrides it. */
/**
 * Language on first visit: ?lang= in the URL, then the visitor's own manual choice (saved),
 * then the browser's preferred language: French -> fr, German -> de, anything else -> US English.
 */
export function initialLang(
  search = location.search,
  storage: Pick<Storage, "getItem"> | null = safeStorage(),
  preferred: readonly string[] = browserLanguages(),
): Lang {
  const q = new URLSearchParams(search).get("lang");
  if (isLang(q)) return q;
  const saved = storage?.getItem(STORAGE_KEY);
  if (isLang(saved)) return saved;
  return detectLang(preferred);
}

/** Only the browser's first (preferred) language counts, so a German-first browser is not shown French. */
export function detectLang(preferred: readonly string[]): Lang {
  const primary = (preferred[0] ?? "").toLowerCase().split(/[-_]/)[0];
  return primary === "fr" ? "fr" : primary === "de" ? "de" : DEFAULT_LANG;
}

function browserLanguages(): readonly string[] {
  if (typeof navigator === "undefined") return [];
  return navigator.languages?.length ? navigator.languages : navigator.language ? [navigator.language] : [];
}

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang, persist = true): void {
  current = lang;
  if (persist) safeStorage()?.setItem(STORAGE_KEY, lang);
  document.documentElement.lang = LOCALES[lang].htmlLang;
  applyTranslations(document);
  listeners.forEach((fn) => fn(lang));
}

export function onLangChange(fn: (lang: Lang) => void): void {
  listeners.add(fn);
}

/** Translate a key, interpolating {placeholders}. Falls back to English, then to the key itself. */
export function t(key: string, vars: Record<string, string | number> = {}, lang: Lang = current): string {
  const msg = LOCALES[lang].messages[key] ?? LOCALES.en.messages[key] ?? key;
  return msg.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/** Elements use data-i18n="key" for text and data-i18n-attr="attr:key;attr2:key2" for attributes. */
export function applyTranslations(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n!);
  });
  root.querySelectorAll<HTMLElement>("[data-i18n-attr]").forEach((el) => {
    for (const pair of el.dataset.i18nAttr!.split(";")) {
      const [attr, key] = pair.split(":");
      if (attr && key) el.setAttribute(attr.trim(), t(key.trim()));
    }
  });
  const title = document.querySelector("title");
  // Each page names its own title and description keys on <body data-title-key data-description-key>.
  const body = typeof document !== "undefined" ? document.body : null;
  if (title) title.textContent = t(body?.dataset.titleKey ?? "meta.title");
  document.querySelector('meta[name="description"]')?.setAttribute("content", t(body?.dataset.descriptionKey ?? "meta.description"));
}

export function formatBytes(n: number, lang: Lang = current): string {
  const nf = new Intl.NumberFormat(LOCALES[lang].htmlLang, { maximumFractionDigits: 1 });
  if (n >= 1024 * 1024) return `${nf.format(n / 1024 / 1024)} ${lang === "fr" ? "Mio" : "MiB"}`;
  if (n >= 1024) return `${nf.format(n / 1024)} ${lang === "fr" ? "Kio" : "KiB"}`;
  return `${nf.format(n)} ${lang === "fr" ? "o" : "B"}`;
}

export function formatDate(iso: string, lang: Lang = current): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return new Intl.DateTimeFormat(LOCALES[lang].htmlLang, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(d);
}
