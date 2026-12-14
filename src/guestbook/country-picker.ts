/**
 * Country field with type-ahead: typing "FR", "fra", "france", "Frankreich" or "etats" finds France.
 * Matches the ISO code and the country names in English, French and German, ignoring case and accents.
 * Accessible combobox (ARIA 1.2 pattern): arrows move, Enter picks, Escape closes; works with touch.
 */
import { LOCALES, t, type Lang } from "../i18n/i18n";
import { h } from "../ui/dom";
import { COUNTRIES, flagEmoji } from "./model";

export interface CountryOption {
  code: string;
  name: string;
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const cache = new Map<string, Map<string, string>>();
function names(lang: string): Map<string, string> {
  let m = cache.get(lang);
  if (!m) {
    m = new Map();
    let dn: Intl.DisplayNames | null = null;
    try {
      dn = new Intl.DisplayNames([lang], { type: "region" });
    } catch {
      dn = null;
    }
    for (const c of COUNTRIES) m.set(c, dn?.of(c) ?? c);
    cache.set(lang, m);
  }
  return m;
}

export function countryLabel(code: string, lang: Lang): string {
  return code ? (names(LOCALES[lang].htmlLang).get(code) ?? code) : "";
}

/** All countries in the interface language, alphabetical. */
export function allCountries(lang: Lang): CountryOption[] {
  const collator = new Intl.Collator(LOCALES[lang].htmlLang);
  return COUNTRIES.map((code) => ({ code, name: countryLabel(code, lang) })).sort((a, b) => collator.compare(a.name, b.name));
}

/**
 * Best matches first: exact code, then a name starting with the query, then a word of a name starting with it,
 * then a name containing it. Names in every interface language count, so "Deutschland" works on the French page.
 */
export function searchCountries(query: string, lang: Lang, limit = 8): CountryOption[] {
  const q = fold(query);
  if (!q) return [];
  const langs = [LOCALES[lang].htmlLang, ...Object.values(LOCALES).map((l) => l.htmlLang)];
  const scored: { opt: CountryOption; score: number }[] = [];
  for (const opt of allCountries(lang)) {
    let score = 0;
    if (q.length === 2 && opt.code.toLowerCase() === q) score = 100;
    for (const [i, l] of langs.entries()) {
      const n = fold(names(l).get(opt.code) ?? "");
      const bonus = i === 0 ? 1 : 0; // the page's own language first
      if (n === q) score = Math.max(score, 90 + bonus);
      else if (n.startsWith(q)) score = Math.max(score, 70 + bonus);
      else if (n.split(" ").some((w) => w.startsWith(q))) score = Math.max(score, 50 + bonus);
      else if (q.length >= 3 && n.includes(q)) score = Math.max(score, 30 + bonus);
    }
    if (score) scored.push({ opt, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.opt);
}

export class CountryPicker {
  private code = "";
  private options: CountryOption[] = [];
  private active = -1;

  constructor(
    private readonly input: HTMLInputElement,
    private readonly list: HTMLUListElement,
    private lang: () => Lang,
  ) {
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", list.id);
    input.autocomplete = "off";
    list.setAttribute("role", "listbox");
    list.hidden = true;
    input.addEventListener("input", () => {
      this.code = "";
      this.open(searchCountries(input.value, this.lang()));
    });
    input.addEventListener("focus", () => input.value && !this.code && this.open(searchCountries(input.value, this.lang())));
    input.addEventListener("keydown", (e) => this.onKey(e));
    input.addEventListener("blur", () => setTimeout(() => this.commit(), 120));
    // pointerdown keeps the focus in the field, so that a tap on a suggestion is not lost on touch screens.
    list.addEventListener("pointerdown", (e) => e.preventDefault());
    list.addEventListener("click", (e) => {
      const li = (e.target as HTMLElement).closest<HTMLLIElement>("li[data-code]");
      if (li) this.pick(li.dataset.code!);
    });
  }

  get value(): string {
    return this.code;
  }

  /** Shows the chosen country's name in the current language (after a language change). */
  refresh(): void {
    if (this.code) this.input.value = `${flagEmoji(this.code)} ${countryLabel(this.code, this.lang())}`;
    this.input.placeholder = t("gb.country_ph");
    if (!this.list.hidden) this.open(searchCountries(this.input.value, this.lang()));
  }

  private open(options: CountryOption[]): void {
    this.options = options;
    this.active = options.length ? 0 : -1;
    if (!this.input.value.trim()) return this.close();
    this.list.replaceChildren(
      ...(options.length
        ? options.map((o, i) =>
            h("li", { id: `${this.list.id}-${o.code}`, role: "option", "data-code": o.code, "aria-selected": i === this.active ? "true" : "false" }, `${flagEmoji(o.code)} ${o.name}`),
          )
        : [h("li", { class: "empty", "aria-disabled": "true" }, t("gb.country_empty"))]),
    );
    this.list.hidden = false;
    this.input.setAttribute("aria-expanded", "true");
    this.highlight();
  }

  private close(): void {
    this.list.hidden = true;
    this.input.setAttribute("aria-expanded", "false");
    this.input.removeAttribute("aria-activedescendant");
  }

  private highlight(): void {
    const items = [...this.list.querySelectorAll<HTMLLIElement>("li[data-code]")];
    items.forEach((li, i) => li.setAttribute("aria-selected", i === this.active ? "true" : "false"));
    const cur = items[this.active];
    if (cur) {
      this.input.setAttribute("aria-activedescendant", cur.id);
      cur.scrollIntoView({ block: "nearest" });
    }
  }

  private onKey(e: KeyboardEvent): void {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (this.list.hidden) {
        this.open(this.input.value ? searchCountries(this.input.value, this.lang()) : []);
        if (this.list.hidden) return;
      }
      e.preventDefault();
      const n = this.options.length;
      if (n) this.active = (this.active + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
      this.highlight();
    } else if (e.key === "Enter" && !this.list.hidden) {
      e.preventDefault();
      const o = this.options[this.active];
      if (o) this.pick(o.code);
    } else if (e.key === "Escape") {
      this.close();
    }
  }

  private pick(code: string): void {
    this.code = code;
    this.close();
    this.refresh();
  }

  /** Leaving the field: an empty field means "rather not say"; otherwise the best match is taken. */
  private commit(): void {
    if (document.activeElement === this.input) return;
    this.close();
    if (!this.input.value.trim()) {
      this.code = "";
      return;
    }
    if (!this.code) {
      const best = searchCountries(this.input.value, this.lang(), 1)[0];
      if (best) this.pick(best.code);
      else this.input.value = "";
    }
  }
}
