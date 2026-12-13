import { describe, expect, it } from "vitest";
import { DEFAULT_LANG, LOCALES, initialLang, t } from "../../src/i18n/i18n";
import { catalog } from "../../src/firmware/catalog";

const keys = (o: Record<string, string>) => Object.keys(o).sort();

describe("translations", () => {
  it("uses US English by default", () => {
    expect(DEFAULT_LANG).toBe("en");
    expect(initialLang("", null, [])).toBe("en");
    expect(initialLang("", null, ["en-US", "fr"])).toBe("en");
    expect(initialLang("?lang=de", null)).toBe("de");
    expect(initialLang("?lang=xx", { getItem: () => "fr" }, ["de-DE"])).toBe("fr");
  });
  it("detects the browser language: French, German, everything else English", () => {
    expect(initialLang("", null, ["fr-FR", "en"])).toBe("fr");
    expect(initialLang("", null, ["fr-CA"])).toBe("fr");
    expect(initialLang("", null, ["de-AT"])).toBe("de");
    expect(initialLang("", null, ["de_CH"])).toBe("de");
    expect(initialLang("", null, ["es-ES", "fr"])).toBe("en");
    expect(initialLang("", null, ["ja"])).toBe("en");
    // a manual choice or ?lang= always wins over the browser
    expect(initialLang("", { getItem: () => "en" }, ["fr-FR"])).toBe("en");
    expect(initialLang("?lang=de", null, ["fr-FR"])).toBe("de");
  });
  it("every language has exactly the English keys, with no empty values", () => {
    for (const [code, l] of Object.entries(LOCALES)) {
      expect(keys(l.messages), code).toEqual(keys(LOCALES.en.messages));
      for (const [k, v] of Object.entries(l.messages)) expect(v.trim(), `${code}:${k}`).not.toBe("");
    }
  });
  it("keeps the same {placeholders} in every language", () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const [code, l] of Object.entries(LOCALES)) {
      for (const [k, v] of Object.entries(LOCALES.en.messages)) expect(ph(l.messages[k]), `${code}:${k}`).toBe(ph(v));
    }
  });
  it("has a label for every catalogue feature, requirement, limitation and status", () => {
    const needed = catalog.variants.flatMap((v) => [
      `variant.${v.id}.name`,
      `channel.${v.channel}`,
      ...v.features.map((f) => `feature.${f}`),
      ...v.releases.map((r) => `status.${r.status}`),
    ]);
    needed.push(...catalog.hardware.flatMap((h) => Object.values(h.variants).map((s) => `hwstatus.${s.status}`)));
    for (const k of needed) expect(LOCALES.en.messages[k], k).toBeTruthy();
  });
  it("interpolates and keeps the signature untranslated", () => {
    expect(t("step3.expected", { archive: "a.zip", binary: "b.bin" }, "fr")).toBe("a.zip ou b.bin");
    for (const l of Object.keys(LOCALES) as (keyof typeof LOCALES)[]) expect(t("footer.signature", {}, l)).toBe("Made with passion by Sam & Pierrot.");
  });
});
