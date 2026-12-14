/** Guestbook page: read the approved messages, write a new one (it is published after a human review). */
import "../styles/main.css";
import "../styles/guestbook.css";
import { createIcons, BookOpen, HeartHandshake, Heart, Languages, PenLine, Send, ShieldCheck, SunMoon, Zap, Radio, MessageSquareHeart } from "lucide";
import { LOCALES, getLang, t } from "../i18n/i18n";
import { celebrate } from "../ui/celebrate";
import { initLang, initTheme } from "../ui/chrome";
import { $, h, icon } from "../ui/dom";
import { loadEntries, sendEntry, solvePow, type PublicEntry } from "./api";
import { COUNTRIES, LIMITS, RADIOS, flagEmoji, textLength, type EntryLang, type RadioModel } from "./model";

let entries: PublicEntry[] | null = null;
let loadFailed = false;
let pow: ReturnType<typeof solvePow> | null = null;
let sending = false;

const form = () => $("gb-form") as HTMLFormElement;
const nameInput = () => $("gb-name") as HTMLInputElement;
const countrySelect = () => $("gb-country") as HTMLSelectElement;
const radioSelect = () => $("gb-radio") as HTMLSelectElement;
const messageInput = () => $("gb-message") as HTMLTextAreaElement;

function htmlLang(): string {
  return LOCALES[getLang()].htmlLang;
}

export function countryName(code: string, lang = htmlLang()): string {
  if (!code) return "";
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function radioLabel(radio: RadioModel): string {
  return t(`gb.radio_${radio}`);
}

/* ---------------- form ---------------- */
function fillSelects(): void {
  const country = countrySelect().value;
  const collator = new Intl.Collator(htmlLang());
  const options = COUNTRIES.map((c) => ({ c, name: countryName(c) })).sort((a, b) => collator.compare(a.name, b.name));
  countrySelect().replaceChildren(h("option", { value: "" }, t("gb.country_none")), ...options.map((o) => h("option", { value: o.c }, `${flagEmoji(o.c)} ${o.name}`)));
  countrySelect().value = country;

  const radio = radioSelect().value || "v4";
  radioSelect().replaceChildren(...RADIOS.map((r) => h("option", { value: r }, radioLabel(r))));
  radioSelect().value = radio;
}

function renderCount(): void {
  const n = textLength(messageInput().value.trim());
  const el = $("gb-count");
  el.textContent = `${n} / ${LIMITS.message}`;
  el.classList.toggle("over", n > LIMITS.message);
}

function setStatus(kind: "" | "busy" | "error", text = ""): void {
  const el = $("gb-status");
  el.className = `gb-status ${kind}`;
  el.textContent = text;
}

/** Starts the invisible anti-bot computation once, as soon as the visitor shows interest in writing. */
function warmPow(): void {
  if (!pow) pow = solvePow();
}

function openForm(focus = true): void {
  const panel = $("write");
  panel.hidden = false;
  $("write-btn").hidden = true;
  warmPow();
  if (focus) {
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
    nameInput().focus({ preventScroll: true });
  }
}

async function submit(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  if (sending) return;
  const name = nameInput().value.trim();
  const message = messageInput().value.trim();
  if (!name) {
    setStatus("error", t("gb.err_name"));
    nameInput().focus();
    return;
  }
  if (textLength(message) < LIMITS.minMessage || textLength(message) > LIMITS.message) {
    setStatus("error", t("gb.err_message", { max: LIMITS.message }));
    messageInput().focus();
    return;
  }
  sending = true;
  ($("gb-submit") as HTMLButtonElement).disabled = true;
  setStatus("busy", t("gb.sending"));
  try {
    const entry = {
      name,
      message,
      country: countrySelect().value,
      radio: radioSelect().value as RadioModel,
      lang: getLang() as EntryLang,
      website: ($("gb-website") as HTMLInputElement).value,
    };
    let result = { ok: false, error: "challenge" } as Awaited<ReturnType<typeof sendEntry>>;
    for (let attempt = 0; attempt < 2 && !result.ok && result.error === "challenge"; attempt++) {
      if (attempt > 0) pow = null; // expired or already used: get a fresh one
      warmPow();
      const solved = await pow!;
      if (!solved) {
        result = { ok: false, error: "unavailable" };
        break;
      }
      result = await sendEntry(entry, solved);
      pow = null; // a challenge is valid only once
    }
    if (result.ok) {
      form().hidden = true;
      $("gb-thanks").hidden = false;
      celebrate($("gb-thanks").querySelector(".success-badge"));
      return;
    }
    const key = result.error === "invalid" ? `gb.err_field_${result.field ?? "message"}` : `gb.err_${result.error}`;
    setStatus("error", t(key, { max: LIMITS.message }));
  } finally {
    sending = false;
    ($("gb-submit") as HTMLButtonElement).disabled = false;
  }
}

/* ---------------- list ---------------- */
function hue(s: string): number {
  let x = 0;
  for (const ch of s) x = (x * 31 + ch.codePointAt(0)!) % 360;
  return x;
}

function entryCard(e: PublicEntry): HTMLElement {
  const initial = [...e.name][0]?.toUpperCase() ?? "?";
  const date = new Intl.DateTimeFormat(htmlLang(), { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${e.date}T00:00:00Z`));
  const avatar = h("span", { class: `gb-avatar h${hue(e.name) % 6}` }, initial);
  return h(
    "article",
    { class: "gb-card", lang: e.lang === "en" ? "en" : e.lang },
    h(
      "header",
      {},
      avatar,
      h(
        "div",
        { class: "gb-who" },
        h("strong", {}, e.name),
        h("span", { class: "small muted" }, [e.country ? `${flagEmoji(e.country)} ${countryName(e.country)}` : "", date].filter(Boolean).join(" · ")),
      ),
    ),
    h("p", { class: "gb-text" }, e.message),
    e.radio !== "unknown" ? h("span", { class: "gb-radio" }, icon(Radio), radioLabel(e.radio)) : null,
  );
}

function renderList(): void {
  const list = $("gb-list");
  const total = $("gb-total");
  if (entries === null) {
    total.textContent = "";
    list.replaceChildren(h("p", { class: "gb-empty muted" }, loadFailed ? t("gb.load_failed") : t("gb.loading")));
    return;
  }
  total.textContent = entries.length ? String(entries.length) : "";
  if (!entries.length) {
    const first = h("button", { type: "button", class: "btn ghost" }, icon(PenLine), t("gb.write"));
    first.addEventListener("click", () => openForm());
    list.replaceChildren(h("div", { class: "gb-empty" }, icon(MessageSquareHeart), h("p", { class: "muted" }, t("gb.empty")), first));
    return;
  }
  list.replaceChildren(...entries.map(entryCard));
}

function renderAll(): void {
  fillSelects();
  renderCount();
  renderList();
  ($("docs-link") as HTMLAnchorElement).href = `../documentation/${getLang() === "fr" ? "fr/" : ""}`;
  ($("gb-privacy-link") as HTMLAnchorElement).href = `../documentation/${getLang() === "fr" ? "fr/" : ""}#guestbook`;
}

function init(): void {
  createIcons({ icons: { BookOpen, HeartHandshake, Heart, Languages, PenLine, Send, ShieldCheck, SunMoon, Zap } });
  initTheme();
  initLang(() => renderAll());
  $("write-btn").addEventListener("click", () => openForm());
  form().addEventListener("submit", (e) => void submit(e));
  form().addEventListener("focusin", warmPow, { once: true });
  messageInput().addEventListener("input", renderCount);
  if (location.hash === "#write") openForm(true);
  window.addEventListener("hashchange", () => location.hash === "#write" && openForm(true));
  renderAll();
  void loadEntries().then((list) => {
    entries = list;
    loadFailed = list === null;
    renderList();
  });
}

init();
