/** Browser capability detection: Web Serial on desktop, WebUSB on Android. */

export type BrowserFamily = "chrome" | "edge" | "chromium" | "opera" | "firefox" | "safari" | "other";

export interface SerialSupport {
  supported: boolean;
  secureContext: boolean;
  family: BrowserFamily;
  reason: "ok" | "ok_usb" | "insecure_context" | "no_web_serial";
  /** How the flasher talks to the radio: Web Serial, or WebUSB with our own CDC adapter. */
  link: "serial" | "usb" | null;
}

/**
 * The WebUSB path (Android) is offered to everyone since it was validated on real phones (ATS Mini V4,
 * and V3S on Android 14). Set to false to hide it again behind `?android` in the page address.
 */
export const USB_LINK_PUBLIC = true;

export function isAndroid(ua: string): boolean {
  return /Android/i.test(ua);
}

type Win = Pick<Window, "isSecureContext" | "navigator"> & { location?: Pick<Location, "search"> };

export function usbLinkAllowed(win: Win): boolean {
  if (USB_LINK_PUBLIC) return true;
  return new URLSearchParams(win.location?.search ?? "").has("android");
}

/**
 * Creating `ble` and `noserial` on the radio's drive (flasher/ble-files.ts) is still being tested on a real V4:
 * the option is only shown when the page is opened with `?ble-files`. Set to true once validated.
 */
export const BLE_FILES_PUBLIC = false;

export function bleFilesAllowed(search: string = typeof location === "undefined" ? "" : location.search): boolean {
  return BLE_FILES_PUBLIC || new URLSearchParams(search).has("ble-files");
}

export function detectBrowserFamily(ua: string): BrowserFamily {
  if (/Edg\//.test(ua)) return "edge";
  if (/OPR\//.test(ua)) return "opera";
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Chromium\//.test(ua)) return "chromium";
  if (/Chrome\//.test(ua)) return "chrome";
  if (/Safari\//.test(ua)) return "safari";
  return "other";
}

export function detectSerialSupport(win: Win = window): SerialSupport {
  const ua = win.navigator.userAgent;
  const family = detectBrowserFamily(ua);
  const secureContext = Boolean(win.isSecureContext);
  const hasSerial = "serial" in win.navigator && Boolean((win.navigator as Navigator).serial);
  const hasUsb = "usb" in win.navigator && Boolean((win.navigator as Navigator).usb);
  if (!secureContext) return { supported: false, secureContext, family, reason: "insecure_context", link: null };
  // On Android, Web Serial (Chrome 148+) only lists ports on some devices, while WebUSB works on any
  // recent Chrome: prefer WebUSB there.
  if (hasUsb && usbLinkAllowed(win) && (isAndroid(ua) || !hasSerial)) {
    return { supported: true, secureContext, family, reason: "ok_usb", link: "usb" };
  }
  if (!hasSerial) return { supported: false, secureContext, family, reason: "no_web_serial", link: null };
  return { supported: true, secureContext, family, reason: "ok", link: "serial" };
}
