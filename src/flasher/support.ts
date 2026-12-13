/** Browser capability detection for Web Serial. */

export type BrowserFamily = "chrome" | "edge" | "chromium" | "opera" | "firefox" | "safari" | "other";

export interface SerialSupport {
  supported: boolean;
  secureContext: boolean;
  family: BrowserFamily;
  reason: "ok" | "insecure_context" | "no_web_serial";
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

export function detectSerialSupport(win: Pick<Window, "isSecureContext" | "navigator"> = window): SerialSupport {
  const family = detectBrowserFamily(win.navigator.userAgent);
  const secureContext = Boolean(win.isSecureContext);
  const hasSerial = "serial" in win.navigator && Boolean((win.navigator as Navigator).serial);
  if (!secureContext) return { supported: false, secureContext, family, reason: "insecure_context" };
  if (!hasSerial) return { supported: false, secureContext, family, reason: "no_web_serial" };
  return { supported: true, secureContext, family, reason: "ok" };
}
