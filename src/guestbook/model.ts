/**
 * Guestbook data model, shared by the page (browser) and the Netlify Functions (server).
 *
 * Personal data is kept to the minimum: what the visitor types (a first name or nickname, an optional country,
 * the radio model and the message), the page language and the date. No e-mail, no account, no cookie, no IP address.
 */

export const LIMITS = { name: 40, message: 600, minMessage: 2 } as const;

/** Radio models offered in the form ("unknown" = "I don't know"). */
export const RADIOS = ["v1", "v3", "v4", "other", "unknown"] as const;
export type RadioModel = (typeof RADIOS)[number];

export const ENTRY_LANGS = ["en", "fr", "de"] as const;
export type EntryLang = (typeof ENTRY_LANGS)[number];

/** Current ISO 3166-1 alpha-2 codes (plus XK, Kosovo). Names and flags come from the browser (Intl.DisplayNames). */
export const COUNTRIES: readonly string[] = (
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT " +
  "MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG " +
  "UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW"
).split(" ");
const COUNTRY_SET = new Set(COUNTRIES);

/** What the browser sends. */
export interface Submission {
  name: string;
  country: string; // "" or an ISO code
  radio: RadioModel;
  message: string;
  lang: EntryLang;
}

/** What is stored and, once approved, shown to everyone. */
export interface Entry extends Submission {
  id: string;
  /** ISO date and time of the submission (UTC). Only the day is shown. */
  createdAt: string;
  /** Things the moderator may want to look at (never shown publicly). */
  flags?: string[];
  /** When this approved entry was included in the weekly e-mail digest to the author (never sent twice). */
  digestSentAt?: string;
  /** When the moderator was alerted that this entry is waiting (never alerted twice). */
  notifiedAt?: string;
}

export type FieldError = "name" | "message" | "country" | "radio";

/** Removes control and invisible characters, normalises spaces and line breaks. */
export function cleanText(s: string, multiline: boolean): string {
  let t = s.normalize("NFC");
  // Control characters (except line breaks), bidi overrides, zero-width characters.
  t = t.replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F​-‏‪-‮⁠-⁯﻿]/g, "");
  t = t.replace(/\r\n?/g, "\n");
  if (!multiline) t = t.replace(/\s+/g, " ");
  else t = t.replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n");
  return t.trim();
}

/** Length in user-perceived characters (so an emoji counts as one). */
export function textLength(s: string): number {
  return [...s].length;
}

/** Validates and cleans what the browser sent. Returns the clean submission or the first invalid field. */
export function parseSubmission(raw: unknown): { ok: true; value: Submission } | { ok: false; field: FieldError } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const name = typeof r.name === "string" ? cleanText(r.name, false) : "";
  if (!name || textLength(name) > LIMITS.name) return { ok: false, field: "name" };
  const message = typeof r.message === "string" ? cleanText(r.message, true) : "";
  if (textLength(message) < LIMITS.minMessage || textLength(message) > LIMITS.message) return { ok: false, field: "message" };
  const country = typeof r.country === "string" ? r.country.toUpperCase() : "";
  if (country && !COUNTRY_SET.has(country)) return { ok: false, field: "country" };
  const radio = r.radio;
  if (typeof radio !== "string" || !(RADIOS as readonly string[]).includes(radio)) return { ok: false, field: "radio" };
  const lang = (ENTRY_LANGS as readonly string[]).includes(r.lang as string) ? (r.lang as EntryLang) : "en";
  return { ok: true, value: { name, message, country, radio: radio as RadioModel, lang } };
}

/** Regional-indicator flag emoji for an ISO code ("" when there is none). */
export function flagEmoji(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
