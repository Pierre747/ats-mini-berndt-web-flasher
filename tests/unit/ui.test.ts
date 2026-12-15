import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { makeMergedImage, makeZip } from "../helpers/synth";
import { catalog } from "../../src/firmware/catalog";

const html = readFileSync(resolve(__dirname, "../../index.html"), "utf8");

beforeAll(async () => {
  document.documentElement.innerHTML = html.replace(/<script[^>]*><\/script>/, "");
  // jsdom has no <dialog> modal support; a minimal stand-in is enough for these tests.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  await import("../../src/main");
});

const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const cards = () => [...document.querySelectorAll<HTMLElement>("#variant-cards .card")];

describe("user interface", () => {
  it("starts in US English, dark theme, with install disabled", () => {
    expect(document.documentElement.lang).toBe("en-US");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(q<HTMLButtonElement>("#install-btn").disabled).toBe(true);
    expect(q("h1").textContent).toMatch(/Flash your ATS Mini/);
  });

  it("shows a three-step wizard that starts on the firmware choice (no radio question), later steps locked", () => {
    const dots = [...document.querySelectorAll<HTMLButtonElement>("#stepper .step-dot")];
    expect(dots).toHaveLength(3);
    expect(dots.map((d) => d.textContent)).toEqual(["Firmware", "File", "Install"]);
    expect(dots[0].getAttribute("aria-current")).toBe("step");
    expect(dots[2].disabled).toBe(true);
    expect(document.getElementById("panel-1")).toBeNull();
    expect(document.getElementById("hardware-list")).toBeNull();
    expect(q("#panel-2").hidden).toBe(false);
    expect(q("#panel-4").hidden).toBe(true);
  });

  it("shows Web Serial as unavailable in a browser without it", () => {
    expect(q("#serial-status").className).toContain("bad");
    expect(q("#serial-help").hidden).toBe(false);
  });

  it("shows two variant cards, the no-BLE one recommended and the BLE one experimental", () => {
    expect(cards()).toHaveLength(2);
    expect(cards()[0].querySelector(".badge")!.textContent).toBe("Recommended");
    expect(cards()[1].querySelector(".badge")!.textContent).toBe("Experimental");
    expect(cards()[1].textContent).toMatch(/no SSTV, WeFAX or audio spectrum/);
    // the BLE build has no I2S, hence no audio spectrum (the author's correction, 2026-12-14)
    expect(cards()[1].textContent).not.toMatch(/Audio spectrum/);
    expect(cards()[0].textContent).toMatch(/Audio spectrum · I2S mod/);
  });

  it("preselects the build without Bluetooth and offers the Bluetooth build to everyone, with the first V4 report", () => {
    const [noble, ble] = cards();
    expect(noble.classList.contains("selected")).toBe(true);
    expect(ble.classList.contains("selected")).toBe(false);
    expect(document.querySelectorAll("#variant-cards .card.disabled")).toHaveLength(0);
    expect(ble.querySelector<HTMLButtonElement>("button")!.disabled).toBe(false);
    expect(noble.textContent).toMatch(/Every ATS Mini · validated on V4/);
    expect(ble.textContent).toMatch(/works on V4 \(first report\)/);
    // the BLE card carries one discreet "Read first" link to the BLE setup section of the docs
    const pill = ble.querySelector<HTMLAnchorElement>("a.read-first")!;
    expect(pill.textContent).toBe("Read first");
    expect(pill.getAttribute("href")).toBe("./documentation/#ble-setup");
    // under the cards, a discreet link explains when Bluetooth is worth it
    expect(q<HTMLAnchorElement>("#why-ble-link").getAttribute("href")).toBe("./documentation/#why-ble");
    expect(q("#why-ble-link").textContent).toBe("Why choose Bluetooth?");
    expect(noble.querySelector("a.read-first")).toBeNull();
    ble.querySelector<HTMLButtonElement>("button")!.click();
    expect(q("#panel-3").hidden).toBe(false);
    expect(q<HTMLAnchorElement>("#download-link").href).toMatch(/^https:\/\/www\.dropbox\.com\/.+targetBLEtest\.zip/);
    q<HTMLButtonElement>("#back-btn").click();
    expect(q("#panel-2").hidden).toBe(false);
    cards()[0].querySelector<HTMLButtonElement>("button")!.click();
    expect(q("#panel-3").hidden).toBe(false);
    // one click to the author's own file for the chosen variant (the link exists in both modes)
    expect(q<HTMLAnchorElement>("#download-link").href).toBe("http://www.hjberndt.de/dvb/targetTinySA.zip");
    expect(q("#download-label").textContent).toBe("Download targetTinySA.zip");
    if (catalog.distribution === "user-supplied") {
      expect(q("#download-hint").textContent).toMatch(/Keep/);
      expect(q("#fetch-btn").hidden).toBe(true);
      expect(q("#manual-file").hidden).toBe(false);
    } else {
      // hosted test build: the manual path is tucked away behind "Use my own file instead"
      expect(q("#manual-file").hidden).toBe(true);
      q<HTMLButtonElement>("#own-file-btn").click();
      expect(q("#manual-file").hidden).toBe(false);
    }
  });

  it("checks a dropped archive and reports an unknown binary without enabling install", async () => {
    const input = q<HTMLInputElement>("#file-input");
    const file = new File([makeZip({ "targetRemoteNoBLE.bin": makeMergedImage() }) as BlobPart], "targetTinySA.zip");
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    input.dispatchEvent(new Event("change"));
    await new Promise((r) => setTimeout(r, 200));
    const report = q("#file-report").textContent!;
    expect(report).toMatch(/Merged ESP32-S3 image/);
    expect(report).toMatch(/not in the catalogue/);
    expect(report).toMatch(/settings and memories will be reset/);
    expect(q<HTMLButtonElement>("#install-btn").disabled).toBe(true);
    expect(q<HTMLButtonElement>("#to-step-4").disabled).toBe(true);
    const override = q<HTMLInputElement>("#unknown-override");
    override.checked = true;
    override.dispatchEvent(new Event("change"));
    expect(q<HTMLButtonElement>("#to-step-4").disabled).toBe(false);
    q<HTMLButtonElement>("#to-step-4").click();
    expect(q("#panel-4").hidden).toBe(false);
    expect(q(".ritual li.active").dataset.r).toBe("power");
    expect(q(".ritual li.active").textContent).toMatch(/Switch the radio ON/);
    // still not connected: install stays disabled
    expect(q<HTMLButtonElement>("#install-btn").disabled).toBe(true);
  });

  it("links to the documentation in the visitor's language", () => {
    expect(q<HTMLAnchorElement>("#docs-link").getAttribute("href")).toBe("./documentation/");
  });

  it("switches language and theme", () => {
    const sel = q<HTMLSelectElement>("#lang-select");
    sel.value = "fr";
    sel.dispatchEvent(new Event("change"));
    expect(document.documentElement.lang).toBe("fr");
    expect(q("h1").textContent).toMatch(/Flashez/);
    expect(q<HTMLAnchorElement>("#docs-link").getAttribute("href")).toBe("./documentation/fr/");
    sel.value = "de";
    sel.dispatchEvent(new Event("change"));
    expect(q("h1").textContent).toMatch(/Flashe dein/);
    expect(q<HTMLAnchorElement>("#help-link").getAttribute("href")).toBe("./documentation/");
    q<HTMLButtonElement>("#theme-toggle").click();
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
