# Changelog

All notable changes to the flasher (not to Berndt's firmware) are listed here.

## [Unreleased]

### Changed
- Redesigned flasher: a four-step wizard (radio, firmware, file, install) with original animated illustrations and very little text. Every safety gate is kept.
- Step 3 has a one-click Download button to the author's own file for the chosen variant (no hosting, no proxy); the build without Bluetooth is preselected on every radio.
- Hosted mode (`distribution: "hosted"` + `hostedPath`) ready for when the author allows redistribution: same-origin fetch, size and SHA-256 must match the catalogue. Off for now.
- Interface language follows the browser on first visit (French, German, otherwise US English); a manual choice always wins.

### Added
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
