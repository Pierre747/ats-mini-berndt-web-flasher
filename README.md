<p align="center">
  <img src="docs/assets/logo.svg" width="96" alt="" />
</p>

<h1 align="center">ATS Mini — Berndt Web Flasher</h1>

<p align="center">
  Install <a href="http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html">H. J. Berndt's</a> alternative firmware on an ATS Mini (ESP32-S3 + SI4732/SI4735) straight from your browser.<br/>
  <a href="README.fr.md">Version française</a> · <a href="docs/DOCUMENTATION.md">Documentation</a>
</p>

> [!NOTE]
> Unofficial tool, work in progress. The firmware belongs to H. J. Berndt The flasher's website serves his files **unmodified, with his permission** (December 2026, until revoked) and checks them before anything is written. They are **not stored in this repository**: the site's build downloads them from the author's links and verifies their SHA-256.

<p align="center"><img src="docs/assets/hero-en.webp" width="760" alt="The flasher: pick your firmware, it is fetched and checked, install" /></p>

## How it works

| 1. Firmware | 2. File | 3. Install |
|:---:|:---:|:---:|
| Without Bluetooth (recommended) or With Bluetooth (experimental) | Fetched for you and checked (size, SHA-256, image structure), or your own ZIP | ESP32-S3 check, explicit confirmation, write at 0x0, MD5 verification |

<p align="center"><img src="docs/assets/flasher-2-hosted-en.webp" width="640" alt="The file is checked in your browser before anything is written" /></p>

## Firmware variants

| | Without Bluetooth | With Bluetooth |
|---|---|---|
| Status | Recommended | Experimental |
| CW · RTTY · audio spectrum · USB serial · TinySA | ✓ | ✓ |
| SSTV · WeFAX (I2S microphone mod) | ✓ | — |
| Bluetooth LE remote control | — | ✓ |
| ATS Mini V4 | validated | not tested yet |

Berndt tested both builds on V1 and V3 only. See [compatibility](docs/DOCUMENTATION.md).

## Safety first

- Only ESP32-S3 devices, only merged images, only address **0x0**.
- SHA-256 of every file compared with a reviewed catalogue.
- Write verified with MD5 read back from the chip.
- Full erase only on request, with a second confirmation.
- Installing **resets the radio's settings** (they are inside the image). [Back up first](docs/DOCUMENTATION.md).

## Documentation

The complete guide (install, backup and restore, compatibility, troubleshooting, privacy) is published with the flasher at `/documentation/` in US English and `/documentation/fr/` in French, dark mode by default. Its source is [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) and [docs/DOCUMENTATION.fr.md](docs/DOCUMENTATION.fr.md), rendered by `npm run docs`.

## Develop locally

```fish
npm ci
npm run dev        # http://localhost:5173
npm test           # unit and interface tests
npm run build      # static site in dist/
```

`npm run build` also runs `npm run firmware`, which downloads the author's archives into `public/firmware/` (ignored by Git) and keeps them only if size and SHA-256 match `firmware/catalog.json`. On Netlify a mismatch stops the deploy; locally it is only reported. Put archives you downloaded yourself in `firmware-local/` (ignored by Git) to run the optional real-file tests.

## Credits

Firmware © H. J. Berndt, all rights reserved, served by the flasher's site with his permission and never redistributed through this repository. Flasher code under the [MIT licence](LICENSE), which does not cover the firmware. Not affiliated with H. J. Berndt, AMNVOLT, Espressif or Skyworks.

<p align="center"><b>Made with passion by Sam &amp; Pierrot.</b></p>
