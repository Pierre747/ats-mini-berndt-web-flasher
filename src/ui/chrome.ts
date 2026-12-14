/** Page chrome shared by the flasher and the guestbook: dark/light theme toggle and language selector. */
import { LOCALES, initialLang, isLang, onLangChange, setLang, type Lang } from "../i18n/i18n";
import { $, h } from "./dom";

export function initTheme(): void {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem("ats-flasher.theme");
  } catch {
    /* storage unavailable */
  }
  document.documentElement.dataset.theme = saved === "light" ? "light" : "dark"; // dark by default
  $("theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ats-flasher.theme", next);
    } catch {
      /* ignore */
    }
  });
}

/** Fills #lang-select, applies the initial language and calls `render` after every change. */
export function initLang(render: (lang: Lang) => void): void {
  const select = $("lang-select") as HTMLSelectElement;
  for (const [code, l] of Object.entries(LOCALES)) select.append(h("option", { value: code }, l.label));
  const lang = initialLang();
  select.value = lang;
  select.addEventListener("change", () => isLang(select.value) && setLang(select.value));
  onLangChange(render);
  setLang(lang, false);
}
