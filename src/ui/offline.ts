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

const state: OfflineState = { ready: false, installable: false, standalone: false };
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

/** Registers the service worker and listens for installability. `onChange` re-renders the page. */
export function initOffline(onChange: () => void): void {
  const env: OfflineEnv = {
    production: import.meta.env.PROD,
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

  navigator.serviceWorker
    .register("./sw.js", { scope: "./" })
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      state.ready = true;
      onChange();
    })
    .catch(() => undefined); // offline mode is a bonus: the online flasher works without it
}
