import { describe, expect, it } from "vitest";
import { searchCountries } from "../../src/guestbook/country-picker";

const first = (q: string, lang: "en" | "fr" | "de" = "fr") => searchCountries(q, lang)[0]?.code;

describe("country search", () => {
  it.each([
    ["FR", "FR"],
    ["fr", "FR"],
    ["fra", "FR"],
    ["France", "FR"],
    ["Frankreich", "FR"],
    ["etats", "US"],
    ["États-Unis", "US"],
    ["allem", "DE"],
    ["Deutschland", "DE"],
    ["royaume", "GB"],
    ["suisse", "CH"],
    ["DE", "DE"],
  ])("finds %s on the French page", (q, code) => expect(first(q)).toBe(code));

  it("works in English and German too, ignoring accents", () => {
    expect(first("germ", "en")).toBe("DE");
    expect(first("osterreich", "de")).toBe("AT");
    expect(first("united k", "en")).toBe("GB");
  });

  it("returns nothing for an empty or unknown query", () => {
    expect(searchCountries("", "fr")).toEqual([]);
    expect(searchCountries("zzzz", "fr")).toEqual([]);
  });
});
