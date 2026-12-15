<p align="center">
  <img src="docs/assets/logo.svg" width="88" alt="" />
</p>

<h1 align="center">ATS Mini — Berndt Web Flasher</h1>

<p align="center">
  <b>H. J. Berndt's firmware on your ATS Mini, in three clicks, from your browser.</b><br/>
  No install, no command line, nothing to download.
</p>

<p align="center">
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/"><img src="docs/assets/readme/flash-button-en.svg" width="460" alt="⚡ Flash my ATS Mini: open the web flasher" /></a>
</p>

<p align="center">
  🖥️ Chrome, Edge or Opera on a computer, 📱 or Chrome on Android &nbsp;·&nbsp; 🔌 a USB-C <b>data</b> cable &nbsp;·&nbsp; 📻 any ATS Mini
</p>

<p align="center"><sub>✈️ <a href="https://ats-mini-berndt-web-flasher.netlify.app/documentation/#offline">Works without internet</a>: installed app, one-file kit or <img src="docs/assets/readme/android-app.svg" height="14" alt="" /> <a href="https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases/latest">Android app, fully offline</a> &nbsp;·&nbsp; 🔔 <a href="https://ats-mini-berndt-web-flasher.netlify.app/documentation/#notifications">Be told about new versions</a></sub></p>

<p align="center"><sub><a href="README.fr.md">🇫🇷 Lire en français</a></sub></p>

<br/>

## 1 · Pick your firmware

**Without Bluetooth** is recommended and already selected. Not sure? [Which one should I choose?](https://ats-mini-berndt-web-flasher.netlify.app/documentation/#variants)
With Bluetooth, the flasher also creates the two files it needs (`ble` and `noserial`) on the radio's drive for you.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/step-1-en-dark.svg" />
    <img src="docs/assets/readme/step-1-en-light.svg" width="760" alt="Step 1: the flasher's strengths scroll by; one switch between Without Bluetooth (recommended) and With Bluetooth (experimental) shows only what changes, then Continue." />
  </picture>
</p>

## 2 · It is fetched and checked for you

Nothing to download: the flasher gets the author's file and checks it before anything can be written.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/step-2-en-dark.svg" />
    <img src="docs/assets/readme/step-2-en-light.svg" width="760" alt="Step 2: the firmware downloads, then four checks turn green: archive, ESP32-S3 image, SHA-256, address 0x0. File verified." />
  </picture>
</p>

## 3 · Plug in, switch on, install

Plug the radio in, switch it on, click **Connect**, then **Install**. Two minutes later: confetti.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/step-3-en-dark.svg" />
    <img src="docs/assets/readme/step-3-en-light.svg" width="760" alt="Step 3: the USB cable is plugged in, the radio switches on, the firmware is written and verified by MD5. Done!" />
  </picture>
</p>

> [!IMPORTANT]
> Installing resets the radio's settings and memories. [Back up first](https://ats-mini-berndt-web-flasher.netlify.app/documentation/#backup) if you care about them: backup and restore are built into the flasher.

<br/>

<p align="center">
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/documentation/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/docs-button-en-dark.svg" />
      <img src="docs/assets/readme/docs-button-en-light.svg" width="350" alt="Questions? Read the docs: backup, troubleshooting, FAQ" />
    </picture></a>
  <a href="https://ats-mini-berndt-web-flasher.netlify.app/guestbook/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/guestbook-button-en-dark.svg" />
      <img src="docs/assets/readme/guestbook-button-en-light.svg" width="350" alt="Say thanks to Berndt: leave a word in the guestbook" />
    </picture></a>
</p>

<br/>

<p align="center"><sub>Firmware by <a href="http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html"><b>H. J. Berndt</b></a>, all rights reserved, served unmodified with his permission and never stored in this repository.</sub></p>
<p align="center"><sub>Flasher code under the <a href="LICENSE">MIT licence</a>, which does not cover the firmware. Unofficial tool, not affiliated with H. J. Berndt, AMNVOLT, Espressif or Skyworks.</sub></p>
<p align="center"><sub>Developers: <a href="https://ats-mini-berndt-web-flasher.netlify.app/documentation/#developers">build it yourself</a>.</sub></p>

<p align="center"><b>Made with passion by Sam &amp; Pierrot.</b></p>
