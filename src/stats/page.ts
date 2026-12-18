/**
 * Unlisted stats page (/documentation/stats/): shows the totals kept by the anonymous install counter
 * (server/flash-count.ts). Read-only: a GET that sends nothing and never counts.
 */
import "../styles/main.css";
import "../styles/guestbook.css";
import { createIcons, Languages, RefreshCw, SunMoon, Zap } from "lucide";
import { LOCALES, getLang, t } from "../i18n/i18n";
import { initLang, initTheme } from "../ui/chrome";
import { $, h } from "../ui/dom";

const URL_ = "../../api/flash-count";

export interface Totals {
  total: number;
  byVariant: Record<string, number>;
}

let totals: Totals | null = null;

/** Keeps only well-formed numbers, so an odd answer never breaks the page. */
export function parseTotals(body: unknown): Totals | null {
  const b = body as { total?: unknown; byVariant?: unknown };
  if (!b || typeof b.total !== "number" || !Number.isSafeInteger(b.total) || b.total < 0) return null;
  const byVariant: Record<string, number> = {};
  if (b.byVariant && typeof b.byVariant === "object") {
    for (const [k, v] of Object.entries(b.byVariant)) if (typeof v === "number" && Number.isSafeInteger(v) && v >= 0) byVariant[k] = v;
  }
  return { total: b.total, byVariant };
}

function variantName(id: string): string {
  const key = `variant.${id}.name`;
  const name = t(key);
  return name === key ? id : name;
}

function render(): void {
  const fmt = new Intl.NumberFormat(LOCALES[getLang()].htmlLang);
  if (!totals) return;
  $("st-total").textContent = fmt.format(totals.total);
  const rows = Object.entries(totals.byVariant).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(([, n]) => n));
  $("st-variants").replaceChildren(
    ...rows.map(([id, n]) => {
      const bar = h("span", { class: "st-bar" });
      bar.style.width = `${(n / max) * 100}%`;
      return h("div", { class: "st-row" }, h("span", { class: "st-name" }, variantName(id)), h("span", { class: "st-track" }, bar), h("strong", { class: "st-n" }, fmt.format(n)));
    }),
  );
}

async function load(): Promise<void> {
  const button = $("st-refresh") as HTMLButtonElement;
  button.disabled = true;
  $("st-status").textContent = "";
  try {
    const res = await fetch(URL_, { method: "GET", credentials: "omit", cache: "no-store" });
    const parsed = res.ok ? parseTotals(await res.json()) : null;
    if (!parsed) throw new Error(String(res.status));
    totals = parsed;
    render();
  } catch {
    $("st-status").textContent = t("stats.unavailable");
    if (!totals) $("st-total").textContent = "–";
  } finally {
    button.disabled = false;
  }
}

function init(): void {
  createIcons({ icons: { Languages, RefreshCw, SunMoon, Zap } });
  initTheme();
  initLang(() => render());
  $("st-refresh").addEventListener("click", () => void load());
  void load();
}

if (typeof document !== "undefined" && document.getElementById("st-total")) init();
