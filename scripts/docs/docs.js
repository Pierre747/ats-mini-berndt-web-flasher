// Documentation page behaviour: theme, language memory, copy buttons, sidebar, scrollspy, back-to-top.
(() => {
  const root = document.documentElement;
  const THEME = "ats-flasher.theme";
  const LANG = "ats-flasher.lang";
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  };

  // Theme: dark by default, shared with the flasher.
  root.dataset.theme = store.get(THEME) === "light" ? "light" : "dark";
  document.querySelector(".theme-toggle")?.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    store.set(THEME, root.dataset.theme);
  });

  // Language: the EN/FR switch remembers the choice (same key as the flasher).
  // First visit of the English page from a French-language browser: go to the French page.
  const docLang = root.dataset.docLang;
  for (const a of document.querySelectorAll("[data-set-lang]")) a.addEventListener("click", () => store.set(LANG, a.dataset.setLang));
  const saved = store.get(LANG);
  const primary = ((navigator.languages && navigator.languages[0]) || navigator.language || "").toLowerCase().split(/[-_]/)[0];
  if (docLang === "en" && (saved === "fr" || (!saved && primary === "fr"))) {
    location.replace(`fr/${location.hash}`);
    return;
  }

  // OS switcher: one choice for every command block, remembered, guessed from the browser on first visit.
  const OS = "ats-flasher.os";
  const guessOs = () => {
    const p = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || "").toLowerCase();
    return p.includes("win") ? "windows" : p.includes("mac") || p.includes("iphone") || p.includes("ipad") ? "macos" : "linux";
  };
  const setOs = (os) => {
    root.dataset.os = os;
    for (const b of document.querySelectorAll("[data-set-os]")) b.setAttribute("aria-pressed", String(b.dataset.setOs === os));
  };
  const savedOs = store.get(OS);
  setOs(["windows", "macos", "linux"].includes(savedOs) ? savedOs : guessOs());
  for (const b of document.querySelectorAll("[data-set-os]")) {
    b.addEventListener("click", () => {
      const before = b.getBoundingClientRect().top;
      setOs(b.dataset.setOs);
      store.set(OS, b.dataset.setOs);
      scrollBy(0, b.getBoundingClientRect().top - before); // keep the clicked switch under the pointer
    });
  }

  // Copy buttons
  const i18n = document.getElementById("i18n")?.dataset ?? {};
  for (const btn of document.querySelectorAll("[data-copy]")) {
    btn.addEventListener("click", async () => {
      const code = btn.closest(".code")?.querySelector("code")?.textContent ?? "";
      try {
        await navigator.clipboard.writeText(code);
        btn.textContent = i18n.copied || "Copied";
        btn.classList.add("done");
        setTimeout(() => { btn.textContent = i18n.copy || "Copy"; btn.classList.remove("done"); }, 1600);
      } catch { /* clipboard unavailable */ }
    });
  }

  // Mobile sidebar
  const menu = document.querySelector(".menu-btn");
  const sidebar = document.getElementById("sidebar");
  menu?.addEventListener("click", () => {
    const open = sidebar.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
  });
  sidebar?.addEventListener("click", (e) => {
    if (e.target.closest("a")) { sidebar.classList.remove("open"); menu?.setAttribute("aria-expanded", "false"); }
  });

  // Scrollspy
  const links = new Map([...document.querySelectorAll(".sidebar a")].map((a) => [a.getAttribute("href").slice(1), a]));
  const heads = [...document.querySelectorAll(".content h2[id], .content h3[id]")];
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      for (const a of links.values()) a.removeAttribute("aria-current");
      const a = links.get(e.target.id);
      if (a) {
        a.setAttribute("aria-current", "true");
        // keep the active link visible inside the sidebar only (never scroll the page itself)
        const top = a.offsetTop - sidebar.clientHeight / 2;
        if (a.offsetTop < sidebar.scrollTop || a.offsetTop > sidebar.scrollTop + sidebar.clientHeight - 40) sidebar.scrollTo({ top });
      }
    }
  }, { rootMargin: "-80px 0px -70% 0px" });
  heads.forEach((h) => spy.observe(h));

  // Back to top
  const top = document.querySelector(".to-top");
  const onScroll = () => top?.classList.toggle("show", scrollY > 600);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
