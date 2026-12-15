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
const sides = () => [...document.querySelectorAll<HTMLButtonElement>("#variant-cards .vside")];
const details = () => q("#variant-details");
const pick = (i: number) => {
  sides()[i].click();
  q<HTMLButtonElement>("#variant-next").click();
};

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

  it("shows the strengths ribbon under the title, once for screen readers and once more for the seamless loop", () => {
    const lists = document.querySelectorAll("#strengths .ribbon-list");
    expect(lists).toHaveLength(2);
    expect(lists[0].getAttribute("aria-hidden")).toBeNull();
    expect(lists[1].getAttribute("aria-hidden")).toBe("true");
    const text = lists[0].textContent!;
    for (const s of ["Every ATS Mini", "3 clicks", "Zero cookies", "Works offline", "Android too", "Verified", "Backup", "Bluetooth set up", "Berndt's decoders", "I2S microphone"]) expect(text).toContain(s);
    expect(lists[0].querySelectorAll("li")).toHaveLength(10);
  });

  it("shows one switch between the two builds, each side with its badge always visible", () => {
    expect(sides()).toHaveLength(2);
    expect(q("#variant-cards").getAttribute("role")).toBe("radiogroup");
    expect(sides()[0].querySelector(".badge")!.textContent).toBe("Recommended");
    expect(sides()[1].querySelector(".badge")!.textContent).toBe("Experimental");
    expect(sides().map((b) => b.getAttribute("role"))).toEqual(["radio", "radio"]);
  });

  it("preselects the build without Bluetooth, shows only what differs, and offers the Bluetooth build to everyone", () => {
    const [noble, ble] = sides();
    expect(noble.getAttribute("aria-checked")).toBe("true");
    expect(ble.getAttribute("aria-checked")).toBe("false");
    // without Bluetooth: the I2S features are gained, Bluetooth control is not there; the rest is in both
    expect([...details().querySelectorAll(".vdiff li.plus")].map((li) => li.textContent)).toEqual(["SSTV · I2S mod", "WeFAX · I2S mod", "Audio spectrum · I2S mod"]);
    expect(details().querySelector(".vdiff li.minus")!.textContent).toBe("Without: Bluetooth remote");
    expect(details().querySelector(".vcommon")!.textContent).toBe("CW, RTTY, USB remote, and TinySA in both builds");
    expect(details().textContent).toMatch(/Every ATS Mini · validated on V4/);
    expect(details().querySelector("a.read-first")).toBeNull();
    // under the switch, a clear link explains what Bluetooth is for
    expect(q<HTMLAnchorElement>("#why-ble-link").getAttribute("href")).toBe("./documentation/#why-ble");
    expect(q("#why-ble-link").textContent).toBe("Bluetooth: what is it for?");
    // the Bluetooth build: the I2S features go away (the author's correction, 2026-12-14), the first V4 report shows
    sides()[1].click();
    expect(sides()[1].getAttribute("aria-checked")).toBe("true");
    expect(q(".vtrack").classList.contains("right")).toBe(true);
    expect([...details().querySelectorAll(".vdiff li.plus")].map((li) => li.textContent)).toEqual(["Bluetooth remote"]);
    expect(details().querySelectorAll(".vdiff li.minus")).toHaveLength(3);
    expect(details().textContent).toMatch(/works on V4 \(first report\)/);
    // the Bluetooth build carries one discreet "Read first" link to the BLE setup section of the docs
    const pill = details().querySelector<HTMLAnchorElement>("a.read-first")!;
    expect(pill.textContent).toBe("Read first");
    expect(pill.getAttribute("href")).toBe("./documentation/#ble-setup");
    // the track itself flips back
    q<HTMLButtonElement>(".vtrack").click();
    expect(sides()[0].getAttribute("aria-checked")).toBe("true");
    pick(1);
    expect(q("#panel-3").hidden).toBe(false);
    expect(q<HTMLAnchorElement>("#download-link").href).toMatch(/^https:\/\/www\.dropbox\.com\/.+targetBLEtest\.zip/);
    q<HTMLButtonElement>("#back-btn").click();
    expect(q("#panel-2").hidden).toBe(false);
    pick(0);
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
