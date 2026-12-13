import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { makeMergedImage, makeZip } from "../helpers/synth";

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
const chip = (label: string) => [...document.querySelectorAll<HTMLButtonElement>("#hardware-list .chip")].find((b) => b.textContent?.includes(label))!;

describe("user interface", () => {
  it("starts in US English, dark theme, with install disabled", () => {
    expect(document.documentElement.lang).toBe("en-US");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(q<HTMLButtonElement>("#install-btn").disabled).toBe(true);
    expect(q("h1").textContent).toMatch(/Install Berndt/);
  });

  it("shows Web Serial as unavailable in a browser without it", () => {
    expect(q("#serial-status").className).toContain("bad");
    expect(q("#serial-help").hidden).toBe(false);
  });

  it("shows two variant cards, the no-BLE one recommended and the BLE one experimental", () => {
    expect(cards()).toHaveLength(2);
    expect(cards()[0].querySelector(".badge")!.textContent).toBe("Recommended");
    expect(cards()[1].querySelector(".badge")!.textContent).toBe("Experimental");
    expect(cards()[1].textContent).toMatch(/no I2S/);
  });

  it("does not offer the BLE build on an ATS Mini V4 and preselects the only allowed variant", () => {
    chip("ATS Mini V4").click();
    const [noble, ble] = cards();
    expect(noble.classList.contains("selected")).toBe(true);
    expect(ble.classList.contains("disabled")).toBe(true);
    expect(ble.querySelector<HTMLButtonElement>("button")!.disabled).toBe(true);
    expect(ble.textContent).toMatch(/not offered for the ATS Mini V4/);
  });

  it("offers the BLE build on a V3", () => {
    chip("ATS Mini V3").click();
    expect(cards()[1].querySelector<HTMLButtonElement>("button")!.disabled).toBe(false);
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
    expect(report).toMatch(/reset the radio's stored settings/);
    expect(q<HTMLButtonElement>("#install-btn").disabled).toBe(true);
  });

  it("keeps Firmware information collapsed by default and opens it on demand", () => {
    const d = q<HTMLDetailsElement>("#info-details");
    expect(d.open).toBe(false);
    expect(d.querySelector("summary")!.textContent).toMatch(/Firmware information/);
    expect(q("#history-table").querySelectorAll("tbody tr").length).toBe(2);
  });

  it("switches language and theme", () => {
    const sel = q<HTMLSelectElement>("#lang-select");
    sel.value = "fr";
    sel.dispatchEvent(new Event("change"));
    expect(document.documentElement.lang).toBe("fr");
    expect(q("h1").textContent).toMatch(/Installez/);
    sel.value = "de";
    sel.dispatchEvent(new Event("change"));
    expect(q("h1").textContent).toMatch(/installieren/);
    q<HTMLButtonElement>("#theme-toggle").click();
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
