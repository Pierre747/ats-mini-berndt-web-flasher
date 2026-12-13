import { describe, expect, it } from "vitest";
import { detectBrowserFamily, detectSerialSupport } from "../../src/flasher/support";

const CHROME = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const EDGE = `${CHROME} Edg/141.0.0.0`;
const FIREFOX = "Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0";

const win = (ua: string, serial: boolean, secure = true) =>
  ({ isSecureContext: secure, navigator: { userAgent: ua, ...(serial ? { serial: {} } : {}) } }) as unknown as Window;

describe("Web Serial detection", () => {
  it("identifies browser families", () => {
    expect(detectBrowserFamily(CHROME)).toBe("chrome");
    expect(detectBrowserFamily(EDGE)).toBe("edge");
    expect(detectBrowserFamily(FIREFOX)).toBe("firefox");
  });
  it("reports support, missing API and insecure contexts", () => {
    expect(detectSerialSupport(win(CHROME, true)).reason).toBe("ok");
    expect(detectSerialSupport(win(FIREFOX, false)).reason).toBe("no_web_serial");
    expect(detectSerialSupport(win(CHROME, true, false)).reason).toBe("insecure_context");
  });
});
