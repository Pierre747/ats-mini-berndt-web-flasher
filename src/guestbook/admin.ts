/**
 * Guestbook moderation page (/guestbook/admin/). Signs in with the secret set as GUESTBOOK_ADMIN_TOKEN on Netlify.
 * The secret is kept in this browser tab only (sessionStorage) and sent only to our own server.
 */
import "../styles/main.css";
import "../styles/guestbook.css";
import { createIcons, Check, KeyRound, Languages, LogOut, SunMoon, Trash2, X, Flag } from "lucide";
import { LOCALES, getLang, t } from "../i18n/i18n";
import { initLang, initTheme } from "../ui/chrome";
import { $, h, icon } from "../ui/dom";
import { API } from "./api";
import { flagEmoji, type Entry } from "./model";

const ADMIN = `../${API}/admin`;
const KEY = "ats-flasher.gb-admin";
let token = "";
let data: { pending: Entry[]; approved: Entry[] } | null = null;

function storage(): Storage | null {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}

async function call(method: "GET" | "POST", body?: unknown): Promise<Response> {
  return fetch(ADMIN, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    credentials: "omit",
    cache: "no-store",
  });
}

async function refresh(): Promise<boolean> {
  let res: Response;
  try {
    res = await call("GET");
  } catch {
    $("login-status").textContent = t("gb.err_network");
    return false;
  }
  if (!res.ok) {
    const err = ((await res.json().catch(() => ({}))) as { error?: string }).error;
    $("login-status").textContent = err === "not_configured" ? t("gba.not_configured") : res.status === 401 ? t("gba.wrong_token") : t("gb.err_unavailable");
    return false;
  }
  data = (await res.json()) as typeof data;
  render();
  return true;
}

async function act(action: "approve" | "reject" | "remove", id: string, button: HTMLButtonElement): Promise<void> {
  button.disabled = true;
  try {
    const res = await call("POST", { action, id });
    if (!res.ok) throw new Error(String(res.status));
    await refresh();
  } catch {
    button.disabled = false;
    alertInline(button, t("gb.err_unavailable"));
  }
}

function alertInline(near: HTMLElement, text: string): void {
  near.closest(".gb-card")?.append(h("p", { class: "gb-status error" }, text));
}

function card(e: Entry, kind: "pending" | "approved"): HTMLElement {
  const lang = LOCALES[getLang()].htmlLang;
  const when = new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(new Date(e.createdAt));
  const country = e.country ? `${flagEmoji(e.country)} ${new Intl.DisplayNames([lang], { type: "region" }).of(e.country) ?? e.country}` : "";
  const actions: HTMLButtonElement[] = [];
  const btn = (cls: string, ic: Parameters<typeof icon>[0], label: string, action: "approve" | "reject" | "remove") => {
    const b = h("button", { type: "button", class: `btn ${cls}` }, icon(ic), label);
    b.addEventListener("click", () => void act(action, e.id, b));
    actions.push(b);
  };
  if (kind === "pending") {
    btn("primary", Check, t("gba.approve"), "approve");
    btn("ghost danger-btn", X, t("gba.reject"), "reject");
  } else {
    btn("ghost danger-btn", Trash2, t("gba.remove"), "remove");
  }
  return h(
    "article",
    { class: "gb-card" },
    h("header", {}, h("div", { class: "gb-who" }, h("strong", {}, e.name), h("span", { class: "small muted" }, [country, t(`gb.radio_${e.radio}`), e.lang.toUpperCase(), when, e.digestSentAt ? `✉ ${t("gba.digest_sent")}` : ""].filter(Boolean).join(" · ")))),
    e.flags?.length ? h("p", { class: "gb-flags" }, icon(Flag), e.flags.map((f) => t(`gba.flag_${f}`)).join(" · ")) : null,
    h("p", { class: "gb-text" }, e.message),
    h("div", { class: "row end" }, ...actions),
  );
}

function render(): void {
  if (!data) return;
  $("login").hidden = true;
  $("board").hidden = false;
  $("logout-btn").hidden = false;
  $("pending-count").textContent = String(data.pending.length);
  $("approved-count").textContent = String(data.approved.length);
  $("pending").replaceChildren(...(data.pending.length ? data.pending.map((e) => card(e, "pending")) : [h("p", { class: "gb-empty muted" }, t("gba.nothing"))]));
  $("approved").replaceChildren(...data.approved.map((e) => card(e, "approved")));
}

function init(): void {
  createIcons({ icons: { KeyRound, Languages, LogOut, SunMoon } });
  initTheme();
  initLang(() => render());
  $("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    token = ($("token") as HTMLInputElement).value.trim();
    void refresh().then((ok) => ok && storage()?.setItem(KEY, token));
  });
  $("logout-btn").addEventListener("click", () => {
    storage()?.removeItem(KEY);
    location.reload();
  });
  token = storage()?.getItem(KEY) ?? "";
  if (token) void refresh();
}

init();
