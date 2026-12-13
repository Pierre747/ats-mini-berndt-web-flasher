# Changelog

All notable changes to the flasher (not to Berndt's firmware) are listed here.

## [Unreleased]

### Added
- Local prototype: Vite + TypeScript static site, esptool-js 0.7.1.
- In-browser ZIP extraction with size, entry-count and path checks.
- ESP32-S3 merged-image analysis: bootloader, partition table (MD5), application, checksums and SHA-256 digests.
- Catalogue `firmware/catalog.json` with the November 2026 builds (pending validation) and hardware profiles; the Bluetooth build is not offered for the ATS Mini V4.
- Install flow: chip and flash-size checks, explicit confirmation, write at 0x0 only, MD5 verification, optional clean install with a second confirmation.
- Experimental web backup (not hardware-validated).
- US English, French and German interface; dark and light themes.
- Technical documentation in English and French, including the CachyOS / fish backup procedure.
