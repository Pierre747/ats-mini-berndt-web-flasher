/**
 * Automatic moderation of guestbook messages, run on the server before anything is stored.
 *
 * Layers, each tuned to refuse clearly unacceptable text and leave the rest to the moderator:
 * 1. English profanity and slurs: obscenity (MIT), which also catches disguised spellings (f*ck, sh1t, fuuuck).
 * 2. French and German profanity and slurs: the LDNOOBW lists written by native speakers (naughty-words, CC BY 4.0),
 *    whole words only, minus a few entries that are ordinary words in a thank-you message (see NOT_RUDE).
 * 3. Threats, calls to violence or suicide, and hate slogans: a short list of phrases in English, French and German
 *    that word lists do not cover ("I will kill you", "je vais te tuer", "ich bringe dich um"…).
 * 4. Links (http://, www.) are refused, because guestbooks are a favourite target of link spam.
 *    A bare domain name ("example.com") is only flagged for the moderator, since radio fans often name websites.
 * Every accepted message still waits for a human approval before it is shown.
 */
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from "obscenity";
import fr from "naughty-words/fr.json" with { type: "json" };
import de from "naughty-words/de.json" with { type: "json" };

export type Refusal = "language" | "violence" | "links";
export type ModerationResult = { ok: true; flags: string[] } | { ok: false; reason: Refusal };

const englishTerms = englishDataset.build();
const english = new RegExpMatcher({
  ...englishTerms,
  // German and French words that contain an English rude word ("Kanal" = channel, a radio word).
  whitelistedTerms: [...(englishTerms.whitelistedTerms ?? []), "kanal", "kanale", "kanäle", "kanalen", "kanälen", "fanal"],
  ...englishRecommendedTransformers,
});

/** List entries that are ordinary words in a friendly message (a bouquet, crazy, a nipple-shaped knob, a rosette…). */
const NOT_RUDE = new Set([
  "con", "folle", "grande folle", "gerbe", "gueule", "bourré", "bourrée", "jouir", "meuf", "péter", "pipi", "caca", "suce", "ménage à trois", "tanche",
  "bonze", "mufti", "lümmel", "popel", "fratze", "nippel", "rosette", "nackt", "bimbo", "milf", "orgasmus", "porno", "penis",
]);
const escapeRe = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
const L = "[\\p{L}\\p{N}]"; // letter or digit, for word boundaries that work with accents
const FR_DE = new RegExp(
  `(?<!${L})(?:${[...fr, ...de].filter((w) => !NOT_RUDE.has(w.toLowerCase())).sort((a, b) => b.length - a.length).map(escapeRe).join("|")})(?!${L})`,
  "iu",
);

/** Undo the usual tricks used to sneak a word past a filter. */
function deobfuscate(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[0@4]/g, (c) => ({ "0": "o", "@": "a", "4": "a" })[c]!)
    .replace(/[1!|]/g, "i")
    .replace(/3/g, "e")
    .replace(/[5$]/g, "s")
    .replace(/7/g, "t")
    .replace(/(\p{L})[*._-](?=\p{L})/gu, "$1") // f.u.c.k, f*ck
    .replace(/(\p{L})\1{2,}/gu, "$1$1"); // fuuuuck -> fuuck
}

const b = (body: string) => new RegExp(`(?<!${L})(?:${body})(?!${L})`, "iu");

/** Threats, incitement to violence or suicide, and well-known hate slogans. */
const VIOLENCE: RegExp[] = [
  // English
  b("(?:i'?ll|i will|i'?m going to|i am going to|gonna|we'?ll|we will)\\s+(?:kill|murder|shoot|stab|hang|rape|hurt|beat up|find)\\s+(?:you|u|ya|him|her|them|y'?all)"),
  b("(?:kill|murder|shoot|stab|hang|rape|burn)\\s+(?:you|u|ya|him|her|them|y'?all|everyone|all of them)"),
  b("kill\\s+yo(?:u|ur)self|kys|go\\s+die|hope\\s+you\\s+die|death\\s+to"),
  b("heil\\s+hitler|sieg\\s+heil|white\\s+power|gas\\s+the\\s+\\p{L}+|14\\s*/?\\s*88"),
  // French
  b("(?:je|on|nous)\\s+(?:vais|va|allons)\\s+(?:te|vous|le|la|les|t'|l')\\s*(?:tuer|buter|crever|massacrer|égorger|egorger|frapper|violer|retrouver)"),
  b("(?:je|on)\\s+(?:te|vous|le|la|les)\\s+(?:tuerai|tuera|buterai|butera|crèverai|égorgerai)"),
  b("(?:tuez|butez|égorgez|egorgez|massacrez)[- ](?:les|le|la|tous)|(?:tue|bute)-(?:les|le|la|toi)"),
  b("va\\s+(?:te\\s+pendre|crever|mourir)|crève|creve|suicide[- ]toi|mort\\s+aux?|à\\s+mort\\s+les|a\\s+mort\\s+les"),
  // German
  b("ich\\s+(?:bring|bringe|werde)\\s+(?:dich|euch|ihn|sie)\\s+(?:um|umbringen|töten|toten|abstechen|erschießen|erschiessen|vergewaltigen)"),
  b("ich\\s+(?:töte|steche|erschieße|erschiesse)\\s+(?:dich|euch|ihn|sie)"),
  b("(?:bring|töte)\\s+dich\\s+(?:um|selbst)|häng\\s+dich\\s+auf|haeng\\s+dich\\s+auf|stirb|verreck\\p{L}*"),
  b("tod\\s+(?:den|allen|dem)|vergas\\p{L}*|ausrotten|ab\\s+ins\\s+gas"),
];

const LINK = /\b(?:https?:\/\/|ftp:\/\/|www\.)|\[url|<a\s|href\s*=/i;
const DOMAIN = /\b[\p{L}0-9-]{2,}\.(?:com|net|org|info|biz|ru|cn|xyz|top|io|co|me|ly|link|click|shop|site|online|store|app|de|fr|uk|eu|tk)\b/iu;

/** Checks one or more texts (name and message) together. */
export function moderate(...texts: string[]): ModerationResult {
  const all = texts.join("\n");
  const plain = deobfuscate(all);
  if (LINK.test(all)) return { ok: false, reason: "links" };
  if (VIOLENCE.some((re) => re.test(all) || re.test(plain))) return { ok: false, reason: "violence" };
  if (english.hasMatch(all) || FR_DE.test(all) || FR_DE.test(plain)) return { ok: false, reason: "language" };
  const flags: string[] = [];
  if (DOMAIN.test(all)) flags.push("domain");
  for (const text of texts) {
    const letters = text.replace(/[^\p{L}]/gu, "");
    if (letters.length >= 20 && letters === letters.toUpperCase()) flags.push("shouting");
  }
  if (/(.)\1{9,}/u.test(all)) flags.push("repeated");
  return { ok: true, flags };
}
