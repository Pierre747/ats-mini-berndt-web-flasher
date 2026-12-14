<p align="center">
  <img src="docs/assets/logo.svg" width="88" alt="" />
</p>

<h1 align="center">ATS Mini — Berndt Web Flasher</h1>

<p align="center">
  <b>H. J. Berndt's firmware on your ATS Mini, in three clicks, from your browser.</b><br/>
  No install, no command line, nothing to download.
</p>

<p align="center">
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/"><b>⚡ Open the flasher</b></a>
  &nbsp;·&nbsp;
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/documentation/"><b>📖 Documentation</b></a>
  &nbsp;·&nbsp;
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/guestbook/?lang=en"><b>💜 Guestbook</b></a>
  &nbsp;·&nbsp;
  <a href="README.fr.md">🇫🇷 Français</a>
</p>

<p align="center">
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/"><img src="docs/assets/flasher-demo-en.webp" width="720" alt="The flasher in action: pick the firmware, it is fetched and checked, connect the radio, install, confetti" /></a>
</p>

## Three steps

| 1 · Firmware | 2 · File | 3 · Install |
|:---:|:---:|:---:|
| <img src="docs/assets/flasher-1-en.webp" width="260" alt="Pick the firmware" /> | <img src="docs/assets/flasher-2-hosted-en.webp" width="260" alt="Fetched and verified" /> | <img src="docs/assets/flasher-4-en.webp" width="260" alt="Done" /> |
| Without Bluetooth (recommended) or with Bluetooth (experimental) | Fetched for you and verified: size, SHA-256, image structure | Plug in, switch on, connect, install. Verified by MD5 |

You need **desktop Chrome, Edge, Chromium or Opera** and a USB-C **data** cable. Works on every ATS Mini: no need to know your model.

> [!NOTE]
> The **Bluetooth** build has no I2S: no SSTV, WeFAX or audio spectrum. It is tested by the author on V1 and V3, not yet on the V4. The build **without Bluetooth** needs the I2S microphone mod for SSTV, WeFAX and the audio spectrum, and a small wire for the CW/RTTY decoders. [Details](https://ats-mini-berndt-web-flasher.netlify.app/documentation/#variants).

## Safe by design

- 🔒 Only an **ESP32-S3** with at least 4 MB of flash, only a merged image, only address **0x0**.
- 🧾 Every file checked against a reviewed catalogue (SHA-256), every write read back and checked (MD5).
- ✋ Nothing is written without your explicit confirmation. Full erase only on request.
- 🏠 Nothing personal leaves your computer: no tracking, no cookies, no third-party scripts.

> [!IMPORTANT]
> Installing resets the radio's settings and memories. [Back up first](https://ats-mini-berndt-web-flasher.netlify.app/documentation/#backup).

## Say thanks to Berndt

Been using the firmware for a while and enjoying it? Leave H. J. Berndt a few words in the **[guestbook](https://ats-mini-berndt-web-flasher.netlify.app/guestbook/?lang=en#write)**. No money involved, just a thank-you he can read. Messages are reviewed before they appear.

## Learn more

The [documentation](https://ats-mini-berndt-web-flasher.netlify.app/documentation/) covers everything else: which build to choose, backup and restore (browser or esptool, for Windows, macOS and Linux), troubleshooting, recovery, Android, privacy.

<details>
<summary><b>For developers</b></summary>

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # unit and interface tests
npm run build      # static site in dist/
```

Vite + TypeScript, [esptool-js](https://github.com/espressif/esptool-js) over Web Serial. `firmware/catalog.json` is the single source of truth for releases and hashes. `npm run build` also runs `npm run firmware`, which downloads the author's archives into `public/firmware/` (ignored by Git) and keeps them only if their size and SHA-256 match the catalogue. Docs sources: [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) and [docs/DOCUMENTATION.fr.md](docs/DOCUMENTATION.fr.md). See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).
</details>

## Credits

The firmware is the work of **[H. J. Berndt](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html)**, all rights reserved. The flasher's website serves his files unmodified, with his permission. They are never stored in this repository. The flasher code is under the [MIT licence](LICENSE), which does not cover the firmware. Unofficial tool, not affiliated with H. J. Berndt, AMNVOLT, Espressif or Skyworks.

<p align="center"><b>Made with passion by Sam &amp; Pierrot.</b></p>
