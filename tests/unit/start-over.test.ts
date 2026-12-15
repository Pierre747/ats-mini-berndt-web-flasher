import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { filled, makeMergedImage, makeZip } from "../helpers/synth";

// A fake serial session: enough to reach the success screen without hardware.
const closed = vi.fn();
const progressSeen: string[] = [];
const prepared = vi.fn(async (): Promise<unknown> => ({ created: ["ble", "noserial"], present: [], root: new Uint8Array(), changedSectors: [0] }));
vi.mock("../../src/flasher/session", async (orig) => {
  const real = await orig<typeof import("../../src/flasher/session")>();
  class FakeSession {
    device = { chipName: "ESP32-S3", description: "ESP32-S3 (QFN56) (revision v0.2)", flashSize: "4MB", flashSizeBytes: 4 * 1048576, mac: "f4:12:fa:00:00:01" };
    static async connect() {
      return new FakeSession();
    }
    assertCompatible() {}
    async install() {
      return { md5: "0".repeat(32) };
    }
    async restore(_data: Uint8Array, md5: string, onProgress?: (p: { phase: string; done: number; total: number }) => void) {
      onProgress?.({ phase: "writing", done: 10, total: 10 });
      progressSeen.push(document.querySelector("#progress-text")?.textContent ?? "");
      return { md5 };
    }
    async prepareBleFiles() {
      return prepared();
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

async function installBle(beforeInstall: () => void = () => undefined, known = true) {
    // Pick the Bluetooth build, load a file, connect and install. `known`: the synthetic image is registered
    // in the catalogue as the Bluetooth build for this run; otherwise it stays an unknown file.
    const image = makeMergedImage();
    const { catalog } = await import("../../src/firmware/catalog");
    const release = catalog.variants.find((v) => v.id === "ble")!.releases[0];
    const realSha = release.binary.sha256;
    if (known) release.binary.sha256 = createHash("sha256").update(image).digest("hex");
    const ble = document.querySelectorAll<HTMLElement>("#variant-cards .card")[1];
    expect(ble.querySelector("a.read-first")).not.toBeNull();
    ble.querySelector<HTMLButtonElement>("button")!.click();
    expect(q("#panel-3").hidden).toBe(false);
    q<HTMLButtonElement>("#own-file-btn").click();
    const input = q<HTMLInputElement>("#file-input");
    const file = new File([makeZip({ "targetBLEtest.bin": image }) as BlobPart], "x.zip");
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    input.dispatchEvent(new Event("change"));
    await tick(200);
    expect(document.querySelector("#unknown-override") === null).toBe(known);
    if (!known) {
      const override = q<HTMLInputElement>("#unknown-override");
      override.checked = true;
      override.dispatchEvent(new Event("change"));
    }
    q<HTMLButtonElement>("#to-step-4").click();
    q<HTMLButtonElement>("#connect-btn").click();
    await tick();
    beforeInstall();
    q<HTMLButtonElement>("#install-btn").click();
    await tick();
    // the confirmation says that ble and noserial will be added to the drive (catalogued build only)
    expect(q("#confirm-ble-files").hidden).toBe(!known);
    if (known) expect(q("#confirm-ble-files").textContent).toMatch(/ble and noserial/);
    const ack = q<HTMLInputElement>("#ack-settings");
    ack.checked = true;
    ack.dispatchEvent(new Event("change"));
    const dlg = q<HTMLDialogElement>("#confirm-dialog");
    dlg.returnValue = "go";
    dlg.dispatchEvent(new Event("close"));
    await tick(100);
    release.binary.sha256 = realSha;
}

describe("Flash another radio", () => {
  it("goes back to the very first step with every choice cleared and the port released", async () => {
    await installBle(() => {
      // connected, before the install: the discreet "back up first?" line is there; the restore is offered in Advanced too
      expect(q("#backup-nudge").hidden).toBe(false);
      expect(q("#restore-block").hidden).toBe(false);
    });
    expect(q("#panel-4").classList.contains("finished")).toBe(true);
    expect(q("#backup-nudge").hidden).toBe(true);
    // the anonymous counter answered: its number is shown on the success screen
    const count = q("#result .flash-count");
    expect(count.hidden).toBe(false);
    expect(count.textContent).toMatch(/Install no\. 1 with this flasher/);
    // Bluetooth build: ble and noserial were added to the drive right after the install, and the screen says so
    expect(prepared).toHaveBeenCalledTimes(1);
    expect(q("#result .ble-files.ok").textContent).toMatch(/ble and noserial are on the radio's drive/);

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

  it("shows the manual procedure when the drive cannot be changed safely", async () => {
    const { BleFilesError } = await import("../../src/flasher/ble-files");
    prepared.mockImplementationOnce(async () => {
      throw new BleFilesError("blank", "never formatted");
    });
    await installBle();
    expect(q("#result .ble-files.ok")).toBeNull();
    const card = q("#result .ble-files");
    expect(card.textContent).toMatch(/Last step for Bluetooth/);
    expect(card.textContent).toMatch(/switch the radio on once/);
    expect(q<HTMLAnchorElement>("#result .ble-files a").getAttribute("href")).toBe("./documentation/#ble-files");
    // the install itself still succeeded
    expect(q("#panel-4").classList.contains("finished")).toBe(true);
  });

  it("does not touch the drive for an unknown file (an older build may not use ble/noserial)", async () => {
    prepared.mockClear();
    await installBle(undefined, false);
    expect(prepared).not.toHaveBeenCalled();
    expect(q("#result .ble-files.ok")).toBeNull();
    const card = q("#result .ble-files");
    expect(card.textContent).toMatch(/Last step for Bluetooth/);
    expect(card.textContent).toMatch(/not in the catalogue/);
    expect(q("#panel-4").classList.contains("finished")).toBe(true);
  });
});

describe("Restore from the first screen", () => {
  it("offers a discreet link on the first screen, and opens the connect step with only the restore", async () => {
    q<HTMLButtonElement>("#result .again")?.click();
    await tick();
    expect(q("#panel-2").hidden).toBe(false);
    expect(q("#restore-entry").hidden).toBe(false);
    q<HTMLAnchorElement>("#restore-entry").click();
    await tick();
    expect(q("#panel-4").hidden).toBe(false);
    expect(q("#s4").textContent).toMatch(/restore/i);
    expect(q("#restore-row").hidden).toBe(false);
    expect(q("#install-row").hidden).toBe(true);
    expect(q("#restore-mode-hint").hidden).toBe(false);
    expect(q<HTMLButtonElement>("#restore-main-btn").disabled).toBe(true);
    // no firmware step is marked as done in this mode
    expect(document.querySelectorAll("#stepper li.done").length).toBe(0);

    q<HTMLButtonElement>("#back-btn").click();
    await tick();
    expect(q("#panel-2").hidden).toBe(false);
    expect(q("#restore-entry").hidden).toBe(false);
    expect(q("#install-row").hidden).toBe(false);
  
    // connect, pick a synthetic 4 MB backup of this radio, confirm: the end is a clear success screen
    q<HTMLAnchorElement>("#restore-entry").click();
    await tick();
    q<HTMLButtonElement>("#connect-btn").click();
    await tick();
    const backup = filled(4 * 1048576);
    backup.set(makeMergedImage(), 0);
    const input = q<HTMLInputElement>("#restore-input");
    Object.defineProperty(input, "files", { value: [new File([backup as BlobPart], "ats-mini-backup-f412fa000001-x.bin")], configurable: true });
    input.dispatchEvent(new Event("change"));
    await tick(300);
    const ack = q<HTMLInputElement>("#ack-restore");
    ack.checked = true;
    ack.dispatchEvent(new Event("change"));
    const dlg = q<HTMLDialogElement>("#restore-dialog");
    dlg.returnValue = "go";
    dlg.dispatchEvent(new Event("close"));
    await tick(200);
    // at 100 % the screen says the whole flash is being checked, not a frozen "100 %"
    expect(progressSeen.at(-1)).toMatch(/Checking the whole flash/);
    expect(q("#panel-4").classList.contains("finished")).toBe(true);
    expect(q("#result .success h3").textContent).toMatch(/Backup restored/);
    q<HTMLButtonElement>("#result .again").click();
    await tick();
    expect(q("#panel-2").hidden).toBe(false);
    history.replaceState(null, "", "/");
  });
});
