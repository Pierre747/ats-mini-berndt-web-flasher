/**
 * Offline mode, page side.
 *
 * - Registers the service worker (dist/sw.js, built from src/offline/sw.template.js). Once it is active,
 *   the flasher, its documentation and the verified firmware archives are stored in the browser and
 *   the page opens and flashes without any network.
 * - Shows an "Install" button when the browser offers to install the flasher as an app
 *   (Chrome/Edge on a computer, Chrome on Android), so it gets its own icon and window.
 * - Asks the browser to keep the stored files (persistent storage) once the app is installed.
 *
 * Nothing here talks to a server: the service worker only reads files of this same site.
 */

export interface OfflineState {
  /** The service worker is active: every file needed offline is stored. */
  ready: boolean;
  /** The browser offers to install the flasher as an app right now. */
  installable: boolean;
  /** The page runs as an installed app (own window). */
  standalone: boolean;
  /** A newer flasher was downloaded while this (older) page was open: reloading shows it. */
  updateReady: boolean;
}

/** The event Chrome fires when the site can be installed (not in the DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface OfflineEnv {
  production: boolean;
  protocol: string;
  secure: boolean;
  hasServiceWorker: boolean;
}

/** The service worker is only used by the deployed site over HTTPS (or localhost), never by the dev server or file://. */
export function offlineAvailable(env: OfflineEnv): boolean {
  return env.production && env.secure && env.hasServiceWorker && (env.protocol === "https:" || env.protocol === "http:");
}

const state: OfflineState = { ready: false, installable: false, standalone: false, updateReady: false };
let deferredPrompt: BeforeInstallPromptEvent | null = null;

export function offlineState(): Readonly<OfflineState> {
  return state;
}

function isStandalone(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches === true || (navigator as { standalone?: boolean }).standalone === true;
}

/** Asks the browser not to evict the stored files under storage pressure (granted silently for installed apps). */
function persistStorage(): void {
  void navigator.storage?.persist?.().catch(() => undefined);
}

/** Shows the browser's own install dialog. */
export async function promptInstall(onChange: () => void): Promise<void> {
  const ev = deferredPrompt;
  if (!ev) return;
  deferredPrompt = null;
  state.installable = false;
  onChange();
  try {
    await ev.prompt();
    if ((await ev.userChoice).outcome === "accepted") persistStorage();
  } catch {
    /* the browser refused to show the dialog: nothing to do */
  }
}

/** Asks a service worker whether it stores this page's own script; null when it does not answer. */
export function askIsCurrent(worker: Pick<ServiceWorker, "postMessage">, scriptUrl: string, timeoutMs = 3000): Promise<boolean | null> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), timeoutMs);
    channel.port1.onmessage = (e: MessageEvent<{ current?: unknown }>) => {
      clearTimeout(timer);
      resolve(typeof e.data?.current === "boolean" ? e.data.current : null);
    };
    worker.postMessage({ type: "is-current", url: scriptUrl }, [channel.port2]);
  });
}

/** Registers the service worker and listens for installability. `onChange` re-renders the page. */
export function initOffline(onChange: () => void): void {
  const env: OfflineEnv = {
    production: import.meta.env.PROD && import.meta.env.MODE !== "kit", // the kit is already a single offline file
    protocol: location.protocol,
    secure: window.isSecureContext,
    hasServiceWorker: "serviceWorker" in navigator,
  };
  if (!offlineAvailable(env)) return;

  state.standalone = isStandalone();
  if (state.standalone) persistStorage();

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // our own discreet button instead of the browser's banner
    deferredPrompt = e as BeforeInstallPromptEvent;
    state.installable = true;
    onChange();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    state.installable = false;
    persistStorage();
    onChange();
  });

  // A new deploy took over while this page was open. If the page came from the network it is already
  // that version; if it came from the offline copy (no or slow network), offer a reload.
  const scriptUrl = new URL(import.meta.url, location.href).href;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const worker = navigator.serviceWorker.controller;
    if (!worker) return;
    void askIsCurrent(worker, scriptUrl).then((current) => {
      if (current !== false) return;
      state.updateReady = true;
      onChange();
    });
  });

  navigator.serviceWorker
    .register("./sw.js", { scope: "./" })
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      state.ready = true;
      onChange();
    })
    .catch(() => undefined); // offline mode is a bonus: the online flasher works without it
}
