# Changelog

All notable changes to the flasher (not to Berndt's firmware) are listed here.

## [Unreleased]

### Changed
- Install counter: the reason is now written to the log and the browser console when the counter cannot be reached (it stays hidden on screen), and the request waits up to 20 s instead of 6 s. The counter function is woken up (read-only GET) when writing starts, so it is warm when the install is reported. Cause: the live counter had recorded the install (total 1) but answered after the page had stopped waiting. The function itself was checked end to end against a local Netlify Blobs server.
- Docs: the "I want to…" card and the serial port section now cover Windows, macOS and Linux (find the port with a copy-paste command per system, Linux permissions, one program at a time), instead of Linux only.
- "Flash another radio" now starts over from the very first step, as on a fresh visit: the port is released, the recommended build is preselected again, the file and options are cleared (reported by Pierre after a successful V4 install).
- Connecting to a serial port with no radio behind it no longer freezes the page (reported by the author): the connection gives up after 25 seconds with a clear message (EN/FR/DE), the port is released, and Back works again. The port is also released after any failed connection.
- Consistency pass after the public launch: Bluetooth limits (no I2S) repeated where users choose it (BLE setup, FAQ, README), "Nothing personal leaves your computer" (the install counter sends only the firmware hash), update-monitoring section marked as planned, credits and contributing rules explain the build-time fetch. Screenshots and README animation refreshed.
- Corrected after the author's remark: the Bluetooth build has no I2S, so it has **no audio spectrum** (on top of no SSTV/WeFAX). The audio spectrum of the build without Bluetooth needs the I2S microphone mod. Fixed in the catalogue, the variant cards (EN/FR/DE) and the docs.
- Public launch: search engines allowed (except the firmware files). The author's archives are no longer stored in Git; `scripts/fetch-firmware.mjs` downloads and verifies them at build time, so a revocation by the author can be honoured.
- On the author's advice (email of 2026-12-14, which also grants permission to host his unmodified files until revoked): the radio-choice step is gone. The wizard has three steps (firmware, file, install); the chip and flash size are checked at connection. Both builds are offered for every radio; the Bluetooth build keeps its "Read first" link and says it is not tested on the V4.
- Step 4: the "plug, power on, connect" cards follow progress (power on highlighted until connected, then the port step); after a verified install only the success screen remains, with a "Flash another radio" button.
- Success screen: confetti and sparkles (skipped with reduced motion) and an anonymous counter of verified installs (Netlify Function + Netlify Blobs; only the image SHA-256 is sent, nothing personal is stored).
- Documentation follows the deployed mode (`::: if hosted` / `::: if user-supplied`): firmware fetched for you, new troubleshooting rows, new screenshots, privacy note on the counter, and a new "Other radios" section linked from step 1.
- Redesigned flasher: a four-step wizard (radio, firmware, file, install) with original animated illustrations and very little text. Every safety gate is kept.
- Step 3 has a one-click Download button to the author's own file for the chosen variant (no hosting, no proxy); the build without Bluetooth is preselected on every radio.
- Hosted mode (`distribution: "hosted"` + `hostedPath`) ready for when the author allows redistribution: same-origin fetch, size and SHA-256 must match the catalogue. Off for now.
- Interface language follows the browser on first visit (French, German, otherwise US English); a manual choice always wins.

### Added
- Guestbook alerts for the moderator (asked by Pierre): a phone notification through ntfy (`GUESTBOOK_NTFY_TOPIC`) and/or an e-mail through Brevo (`GUESTBOOK_NOTIFY_TO`) when messages wait for review, at most every 15 minutes, each message announced once, with a link to the moderation page. Scheduled function `guestbook-notify`.
- Guestbook: the country field searches as you type (ISO code, or the name in English, French or German, accents ignored: "FR", "fra", "Frankreich" all find France), instead of a long drop-down list (asked by Pierre).
- Guestbook (`/guestbook/`, EN/FR/DE) to leave H. J. Berndt a thank-you: "Show some love" button on the success screen (with a note that no money is involved), links in the top bar, footer and README. Messages wait for approval on `/guestbook/admin/` (secret in the `GUESTBOOK_ADMIN_TOKEN` environment variable). Anti-spam without third parties or cookies: self-hosted ALTCHA proof of work, honeypot, one use per challenge, 3 messages per connection per day (keyed hash of the IP, kept two days at most), at most 200 messages waiting. Automatic refusal of swear words and insults (obscenity for English, LDNOOBW lists for French and German), threats and hate slogans (EN/FR/DE phrase list) and links, with a friendly reason shown to the writer. Optional weekly e-mail digest to the author through Brevo ("postcard" design chosen by Pierre, header picture `public/email/guestbook-header.png`, originals plus a DeepL German translation when `DEEPL_API_KEY` is set), off unless configured. Netlify Functions `guestbook`, `guestbook-admin`, `guestbook-digest`; docs EN/FR "Guestbook" section.
- Documentation: every command block has a Windows / macOS / Linux switcher (PowerShell, macOS Terminal, Linux fish and bash); the choice applies to the whole page, is remembered and guessed from the browser on first visit.
- Documentation site generated from Markdown (`npm run docs`, markdown-it 15.0.3): `/documentation/` (US English) and `/documentation/fr/` (French), dark mode, sidebar contents, "I want to…" tiles, admonitions, copy buttons, release and compatibility tables generated from the catalogue.
- Local prototype: Vite + TypeScript static site, esptool-js 0.7.1.
- In-browser ZIP extraction with size, entry-count and path checks.
- ESP32-S3 merged-image analysis: bootloader, partition table (MD5), application, checksums and SHA-256 digests.
- Catalogue `firmware/catalog.json` with the November 2026 builds (pending validation) and hardware profiles; the Bluetooth build is not offered for the ATS Mini V4.
- Install flow: chip and flash-size checks, explicit confirmation, write at 0x0 only, MD5 verification, optional clean install with a second confirmation.
- Experimental web backup (not hardware-validated).
- US English, French and German interface; dark and light themes.
- Technical documentation in English and French, including the CachyOS / fish backup procedure.
