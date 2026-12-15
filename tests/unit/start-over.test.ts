import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { makeMergedImage, makeZip } from "../helpers/synth";

// A fake serial session: enough to reach the success screen without hardware.
const closed = vi.fn();
const prepared = vi.fn();
vi.mock("../../src/flasher/session", async (orig) => {
  const real = await orig<typeof import("../../src/flasher/session")>();
  class FakeSession {
    device = { chipName: "ESP32-S3", description: "ESP32-S3 (QFN56) (revision v0.2)", flashSize: "16MB", mac: "f4:12:fa:00:00:01" };
    static async connect() {
      return new FakeSession();
    }
    assertCompatible() {}
    async install() {
      return { md5: "0".repeat(32) };
    }
    async prepareBleFiles() {
      prepared();
      return { created: ["ble", "noserial"], present: [], root: new Uint8Array(), changedSectors: [0] };
    }
    async reset() {}
    async close() {
      closed();
    }
  }
  return { ...real, FlasherSession: FakeSession };
});

const html = readFileSync(resolve(__dirname, "../../index.html"), "utf8");
const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const tick = (ms = 50) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  document.documentElement.innerHTML = html.replace(/<script[^>]*><\/script>/, "");
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  Object.defineProperty(navigator, "serial", { value: { requestPort: async () => ({}) }, configurable: true });
  Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
  window.scrollTo = () => undefined;
  // hosted download never answers here: the test supplies its own file
  globalThis.fetch = ((url: string) =>
    String(url).includes("api/flash-count")
      ? Promise.resolve(new Response(JSON.stringify({ total: 1 }), { status: 200, headers: { "Content-Type": "application/json" } }))
      : new Promise<Response>(() => undefined)) as typeof fetch;
  await import("../../src/main");
});

async function installBle(beforeInstall: () => void = () => undefined) {
    // Pick the Bluetooth build, load a file, connect and install.
    const ble = document.querySelectorAll<HTMLElement>("#variant-cards .card")[1];
    expect(ble.querySelector("a.read-first")).not.toBeNull();
    ble.querySelector<HTMLButtonElement>("button")!.click();
    expect(q("#panel-3").hidden).toBe(false);
    q<HTMLButtonElement>("#own-file-btn").click();
    const input = q<HTMLInputElement>("#file-input");
    const file = new File([makeZip({ "targetBLEtest.bin": makeMergedImage() }) as BlobPart], "x.zip");
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    input.dispatchEvent(new Event("change"));
    await tick(200);
    const override = q<HTMLInputElement>("#unknown-override");
    override.checked = true;
    override.dispatchEvent(new Event("change"));
    q<HTMLButtonElement>("#to-step-4").click();
    q<HTMLButtonElement>("#connect-btn").click();
    await tick();
    beforeInstall();
    q<HTMLButtonElement>("#install-btn").click();
    await tick();
    const ack = q<HTMLInputElement>("#ack-settings");
    ack.checked = true;
    ack.dispatchEvent(new Event("change"));
    const dlg = q<HTMLDialogElement>("#confirm-dialog");
    dlg.returnValue = "go";
    dlg.dispatchEvent(new Event("close"));
    await tick(100);
}

describe("Flash another radio", () => {
  it("goes back to the very first step with every choice cleared and the port released", async () => {
    await installBle();
    expect(q("#panel-4").classList.contains("finished")).toBe(true);
    // the anonymous counter answered: its number is shown on the success screen
    const count = q("#result .flash-count");
    expect(count.hidden).toBe(false);
    expect(count.textContent).toMatch(/Install no\. 1 with this flasher/);
    // Bluetooth build: the last step (ble + noserial on the drive) is explained, with a link to the how-to
    expect(q("#result .ble-files").textContent).toMatch(/Last step for Bluetooth/);
    expect(q<HTMLAnchorElement>("#result .ble-files a").getAttribute("href")).toBe("./documentation/#ble-files");
    // the automatic option is a hidden test feature: not offered, not used
    expect(prepared).not.toHaveBeenCalled();

    q<HTMLButtonElement>("#result .again").click();
    await tick();

    expect(closed).toHaveBeenCalled();
    expect(q("#panel-2").hidden).toBe(false);
    expect(q("#panel-4").hidden).toBe(true);
    expect(q("#panel-4").classList.contains("finished")).toBe(false);
    expect(q("#result").textContent).toBe("");
    expect(q("#file-report").textContent).toBe("");
    // install step locked again until a file is checked
    expect([...document.querySelectorAll<HTMLButtonElement>(".step-dot")].map((b) => b.disabled)).toEqual([false, false, true]);
    // the recommended build (without Bluetooth) is preselected again, as on a fresh visit
    const [noble, bleAgain] = document.querySelectorAll<HTMLElement>("#variant-cards .card");
    expect(noble.classList.contains("selected")).toBe(true);
    expect(bleAgain.classList.contains("selected")).toBe(false);
  });

  it("with ?ble-files, can create ble and noserial on the drive right after the install", async () => {
    history.replaceState(null, "", "/?ble-files");
    try {
      await installBle(() => {
        expect(q("#ble-files-opt").hidden).toBe(false);
        q<HTMLInputElement>("#ble-files").checked = true;
      });
      expect(prepared).toHaveBeenCalledTimes(1);
      expect(q("#result .ble-files.ok").textContent).toMatch(/ble and noserial are on the radio's drive/);
      q<HTMLButtonElement>("#result .again").click();
      await tick();
      expect(q<HTMLInputElement>("#ble-files").checked).toBe(false);
    } finally {
      history.replaceState(null, "", "/");
    }
  });
});
