# ATS Mini Berndt Web Flasher — Documentation

Everything you need to install **H. J. Berndt's alternative firmware** on an **ATS Mini** receiver (ESP32-S3 + SI4732/SI4735) from your browser: what the flasher does, what it checks, what it erases, how to back up and restore your radio, and what to do when something goes wrong.

::: if hosted
> [!NOTE]
> This flasher is an **unofficial** tool made by Sam & Pierrot. The firmware is the work of **H. J. Berndt**. With the author's permission, the flasher **fetches an unmodified copy** of his file for you and checks it (size and SHA-256) before anything can be written.
::: endif
::: if user-supplied
> [!NOTE]
> This flasher is an **unofficial** tool made by Sam & Pierrot. The firmware is the work of **H. J. Berndt** and is **not distributed** by this project: you download it from [the author's website](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html) and the flasher only installs the file you give it.
::: endif

## I want to… {#i-want-to}

::: tiles
- zap | [Install the firmware](#install) | The three steps of the flasher, one by one.
- hard-drive | [Back up my radio first](#backup) | A full copy of the flash, from the browser or with esptool.
- undo | [Go back to my old firmware](#restore) | Restore a backup taken from this radio, from the browser or with esptool.
- radio | [Know which version to choose](#variants) | With or without Bluetooth, and what is tested on which radio.
- terminal | [Get the radio's port working](#serial-port) | Windows, macOS or Linux: find the port, open it, fix access.
- usb | [Flash from an Android phone](#android) | In Chrome, with a USB-C OTG adapter. No app, no computer.
- plane | [Flash without internet](#offline) | Prepare it once, then flash anywhere, even in airplane mode.
- smartphone | [Install the Android app](#android-app) | Works with no network at all. No Google, no Play Store, firmware inside.
- life-buoy | [Fix a problem](#troubleshooting) | Every error message, what it means and what to do.
- shield | [Know what happens to my data](#privacy) | Nothing personal is uploaded. Ever.
- list | [See the known releases](#releases) | Dates, statuses and SHA-256 of every build.
- bell | [Be told about new versions](#notifications) | GitHub, a feed reader, or a small badge on the page.
- code | [Build the flasher myself](#developers) | Run it locally, test it, contribute.
:::

## Quick start {#quick-start}

1. Open the flasher in **desktop Chrome, Edge, Chromium or Opera**, or in **Chrome on an Android phone** ([details](#android)).
2. Keep the **firmware without Bluetooth** (recommended, preselected) or flip the switch to the experimental Bluetooth build. You do **not** need to know which ATS Mini model you own.
::: if hosted
3. The flasher **fetches the firmware for you** and checks it. Wait for **File verified**, then **Continue**.
::: endif
::: if user-supplied
3. **Download** the ZIP from Berndt's website and **drop it** into the flasher. It is checked locally.
::: endif
4. Plug in the radio with a **data** cable, **switch it ON**, click **Connect** and pick its port.
5. Click **Install**, tick the confirmation, then **Install now**.
6. When you see **Done!** (and the confetti), switch the radio off and on again.

> [!IMPORTANT]
> Every install **resets the radio's settings and memories** (see [What gets erased](#what-is-erased)). If you care about them, [back up](#backup) or export them first.

## Before you start {#before-you-start}

> [!CAUTION]
> The author describes his firmware as a personal, evolving build and his page as a development log that may contain mistakes. Installing it is **at your own risk**, exactly as with his own instructions. This flasher adds safety checks, but it cannot make the firmware itself bug-free.

### What you need {#what-you-need}

| | |
|---|---|
| Radio | An ATS Mini (ESP32-S3 + SI4732/SI4735) with **at least 4 MB of flash** |
| Cable | A USB-C cable that carries **data** (many cheap cables only charge) |
| Computer or phone | Windows, macOS, Linux or ChromeOS with a desktop browser, or an Android phone or tablet with a USB-C OTG adapter |
| Browser | Chrome, Edge, Chromium or Opera, version 89 or later; on Android, Chrome ([details](#browsers)) |
::: if hosted
| Firmware | Nothing to download: the flasher fetches the author's file and checks it |
::: endif
::: if user-supplied
| Firmware | The ZIP archive from [Berndt's download section](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html#download) |
::: endif
| Time | About 2 minutes for an install, 2 to 5 minutes for a full backup |

### Do I need to know my radio model? {#identify-your-radio}

**No.** The author's firmware runs on every ATS Mini, and there is no flash-size distinction to make: the same file fits all of them. Many people do not know exactly which version they bought, so the flasher does not ask. When you connect, it reads the chip itself and **refuses** anything that is not an ESP32-S3 with at least 4 MB of flash.

Your model only matters in two cases:

- **The Bluetooth build**: the author tested it on **V1 and V3**. On a **V4**, the maintainer reports that it works (first test, December 2026). See [Bluetooth on the ATS Mini V4](#ble-on-v4).
- **Hardware modifications** for the decoders: the author documents them for the open V1 design. See [Hardware modifications](#hardware-mods).

If you want to know: "ATS MINI V4" is usually printed on the front of a V4; the box or the listing of a V3 says V3; the V1 is the original open-hardware design. Other compatible receivers are listed in [Which radios it runs on](#other-radios).

### Back up first {#backup-first}

A backup is the only way to get back **exactly** what is on your radio today: firmware, settings and the files on its USB drive. It takes a few minutes. See [Backup and restore](#backup).

The author specifically recommends saving the firmware the radio came with, because some newer units have issues with their built-in display: with a backup you can always go back to the original state. (He suggests a 2 MB dump; our procedures read the **whole** flash, which is safer.)

## Install step by step {#install}

### Step 1: the firmware variant {#step-variant}

![Step 1: choose the firmware variant](assets/flasher-1-en.webp)

Under the title, a ribbon slowly scrolls through what the flasher does for you: every ATS Mini, 3 clicks, zero cookies, offline use, Android, SHA-256 checks, backup and restore, automatic Bluetooth setup, and the author's decoders, I2S microphone and TinySA link. It pauses under the mouse pointer, and stands still (wrapped on several lines) if your system asks for reduced motion. It disappears once you move on to the next steps.

The flasher opens directly on this step: there is no question about your radio. The choice is **one switch**: on the left, the build **without Bluetooth**, marked **Recommended** by the author and **preselected**; on the right, the build **with Bluetooth**, marked **Experimental**. Both badges always stay visible. Click either side, or the switch itself, then **Continue**.

Right under the switch, **Bluetooth: what is it for?** leads to [the three uses it is made for](#why-ble). Below, the flasher shows **only what changes** between the two builds: in green what the chosen build has, struck through what it does not have, and one line for what both builds share (CW, RTTY, USB remote and TinySA). With the Bluetooth build, a **Read first** link leads to [what to do after installing it](#ble-setup). A small line under **Continue** gives the latest known release, its build date and on which radios it has been tested:

- **Without Bluetooth**: every ATS Mini; validated on a V4 with this flasher, tested by the author on V1 and V3.
- **With Bluetooth**: tested by the author on V1 and V3; **works on a V4** according to a first test by the maintainer, not yet validated.

The full table is in [Compatibility by radio](#compatibility).

### Step 2: the firmware file {#step-file}

::: if hosted
![Step 2: the firmware, fetched and verified for you](assets/flasher-2-hosted-en.webp)

There is **nothing to download**. As soon as you reach this step, the flasher fetches the author's file for the variant you chose (`targetTinySA.zip` without Bluetooth, `targetBLEtest.zip` with Bluetooth) from this site and checks it:

- its **size** and its **SHA-256** must match the catalogue exactly, otherwise it is refused;
- then the ZIP is opened **in your browser** and every check listed in [File checks explained](#file-checks) runs on the firmware inside.

When **File verified** appears, click **Continue**. The file is not modified in any way: it is the author's original build.

If the download fails (no connection, file changed), click **Get the firmware** to try again. **Use my own file instead** lets you drop a ZIP or `.bin` you already have, for example a newer build from the author's page, or an older release you prefer ([how](#older-release)); it goes through the same checks.
::: endif
::: if user-supplied
![Step 2: drop the firmware file](assets/flasher-2-en.webp)

1. Click the big **Download** button. It points straight to the author's own file for the variant you chose (`targetTinySA.zip` without Bluetooth, from Berndt's site; `targetBLEtest.zip` with Bluetooth, from the author's Dropbox link). The flasher does not host or relay the file.
2. Drop the downloaded ZIP on the flasher, or click the drop zone to choose it. You can also drop the `.bin` from inside the ZIP.

If you prefer, **or open the author's download page** takes you to the download section of Berndt's page.

> [!TIP]
> Berndt's website uses plain HTTP. Chrome and Edge may say the download "can't be downloaded securely" or is "insecure": open the downloads list and choose **Keep**. The flasher checks the SHA-256 of the file anyway before anything is written.

The file is opened **in your browser**, never uploaded. The flasher then runs every check listed in [File checks explained](#file-checks).
::: endif

The verdict:

- **File verified** (green): the file is intact and its SHA-256 matches a known release. Click **Continue**.
- **Unknown file** (amber): the file is a valid image but is not in the catalogue, for example an older release you prefer or a newer one that has not been checked yet. You must tick an explicit "I understand the risk" box to continue. See [Unknown files](#unknown-file).
- **File rejected** (red): the file is damaged, is not a merged ESP32-S3 image, or does not match the variant you chose. Installation is impossible.

Click **N checks passed** to see the detailed list and the file's SHA-256.

### Step 3: connect and install {#step-install}

![Step 3: plug, power on, flash](assets/flasher-3-en.webp)

The three cards follow you: **Switch the radio ON** is highlighted until the radio is connected, then the cards turn green and **Connect and pick its port** is highlighted.

1. **Plug in** the radio with a USB data cable.
2. **Switch the radio ON.** A radio that is switched off does not appear as a serial port and cannot be detected. This is the most common cause of trouble.
3. Click **Connect** and pick the port in the browser's list. It is usually called "USB JTAG/serial debug unit" or shows the ID `303a:1001`.

The flasher talks to the ESP32-S3 bootloader and shows the chip, its flash size and its MAC address. It **refuses** to continue if the chip is not an ESP32-S3, if the flash size cannot be read, or if the flash is too small for the image.

> [!NOTE]
> When the flasher connects, the radio's **screen goes dark**. This is normal: the chip has switched to download mode. It comes back after the install, when you switch the radio off and on.

Once connected, a discreet line under the radio's name offers **Keep a copy of your radio first** ([web backup](#web-backup)): optional, but the only way to go back to exactly what is on the radio today.

4. Click **Install**. A confirmation window sums up what will be written and where. Tick **I understand that my settings will be reset**, then **Install now**.
5. The progress bar shows the writing, then the verification. Do **not** unplug the radio during this time.
6. When **Done!** appears, switch the radio off and on again.

![Done: the success screen](assets/flasher-4-en.webp)

The success screen replaces the steps: a short confetti burst (skipped if your system asks for reduced motion), the MD5 of the written data, and the number of verified installs made with this flasher (see [Privacy](#privacy)). **Flash another radio** starts over from step 1, as on a fresh visit: the port is released and you choose the firmware (with or without Bluetooth) again for the next radio.

### What happens during an install {#what-happens}

1. The image is written **only at address 0x0**. The flasher refuses any other address.
2. Flash size, mode and frequency in the image header are **kept as they are** (no patching of the author's binary).
3. Data is sent compressed, then the chip computes the **MD5** of the written range.
4. The flasher compares that MD5 with the MD5 of the file. If they differ, it reports an error and asks you to install again.
5. **Catalogued Bluetooth build only:** the flasher adds two empty files, `ble` and `noserial`, to the radio's USB drive (they are needed by this build, see [below](#ble-files)). It reads the drive first, changes only its file list (one 4 KB block), checks it by MD5 and puts the original back if the check fails. Files already on the drive are kept. If the drive cannot be changed safely (for example after a clean install, when it does not exist yet), nothing is written and the success screen tells you to create them by hand.
6. The radio is reset. The flasher disconnects.
::: if hosted
7. Only now, the page adds one to the anonymous install counter (see [Privacy](#privacy)).
::: endif

### After the install {#after-install}

- Switch the radio off and on. The first start may take a few seconds longer.
- Your settings are back to defaults: set the volume, bands and options again, or [put your exported memories back](#import-memories).
- **Check which build is running.** The firmware has no version number, only a build date. Open menu **10 BAND** and go to its last entry: it reads **SW** on the November 2026 build and **ALL** on the February 2026 build. Over the USB serial console, `?` also answers with a status line (builds from October 2026 on).
- **Import files left on the drive apply again.** A `mem.txt`, `setting.txt` or `user.txt` still on the radio's USB drive is read again at the first start after the install. That is handy to get your memories back, but remove these files once they are applied ([details](#import-memories)).
- Files on the radio's USB drive are normally still there (see below). With the Bluetooth build, `ble` and `noserial` have been added.
- **Charge-only cable for everyday use.** The firmware sends serial data on its own. A USB **data** cable plugged into a power bank can slow the firmware down a lot (decoders give garbage, the interface stutters). For charging, use a simple charge-only cable.
- **USB and shortwave noise.** While a computer is connected by USB, shortwave reception is often disturbed. A USB isolator (for example an ADUM3160 USB-to-USB isolator) removes most of that noise.
- **The radio's USB drive** (hold the encoder while switching on) is not a real USB stick: its flash memory has a limited number of write cycles (around 100,000). Always **eject** it on the computer after writing to it.
- If the screen stays dark, see [Recovery](#recovery).

## What gets erased {#what-is-erased}

> [!WARNING]
> Berndt's image covers the **NVS** area (0x9000 to 0xDFFF) with blank bytes. Every install, even a standard one, **resets the radio's settings and memories**.

| Area | Content | Standard install | Clean install |
|---|---|---|---|
| Bootloader, partition table, application | the firmware | replaced | replaced |
| NVS (0x9000) | settings, memories | **reset** | **reset** |
| otadata (0xE000) | which app slot starts | reset (starts app0) | reset |
| app1 (0x150000) | unused second slot | left as is | erased |
| FAT drive (0x290000) | files on the radio's USB drive | **normally kept** (Bluetooth build: `ble` and `noserial` added) | **deleted** |

### The radio's USB drive {#usb-drive}

The firmware turns part of the flash (about 1.3 to 1.4 MB) into a small USB drive, where it keeps its files.

1. Switch the radio **off**.
2. **Hold the knob** (the encoder) down and switch the radio on: a drive symbol appears on the screen.
3. Plug in a **data** cable. The computer shows a new removable drive (often **NO NAME**). If nothing appears, unplug and plug the cable back in while the radio stays on. A phone or tablet works too, with a USB-C to USB-C (OTG) cable.
4. Copy files at the **root** of the drive, using a plain-text editor for `.txt` files.
5. **Eject** the drive, then switch the radio off and on **without** holding the knob to use it as a radio.

> [!TIP]
> On a Mac, deleted files go to a hidden `.Trashes` folder on the drive, and Finder adds `._` companion files of 4 KB each. On such a small drive they fill it quickly: empty the Trash before ejecting.

### Export your memories and settings first {#export-memories}

The firmware writes its own exports to its USB drive. Do it in **normal use** (radio started without holding the knob), not in drive mode:

1. Check that menu **07 SoftMute** is **not 0** (1 is the default). At 0, the steps below only **show** the file on the screen and write nothing: this is the most common reason for a missing export.
2. Set menu **12 Backlight** to the number of the export you want, then **hold the knob** until **Freeze** appears (about 3.5 s). No message confirms it.

| Backlight | File written | Content |
|---|---|---|
| 51 | `memo.txt` | the 64 memories |
| 52 | `stations.txt` | the AM station list (useful if you loaded your own) |
| 54 | `settings.txt` | the settings (experimental) |

3. Put Backlight and SoftMute back to your usual values.
4. Restart in [drive mode](#usb-drive) and copy the files to your computer before installing.

Over the USB serial console, `4` also prints the memories.

### Put your memories back after the install {#import-memories}

The radio reads three **import** files at every normal start. Each one is a copy of an export, renamed, whose first line is a fixed number:

| Export | Rename the copy to | First line | Effect |
|---|---|---|---|
| `memo.txt` | `mem.txt` | `9999` | overwrites the memory slots it lists |
| `stations.txt` | `user.txt` | `9998` | replaces the built-in AM station list |
| `settings.txt` | `setting.txt` | `9997` | overrides the settings it lists (experimental) |

1. In [drive mode](#usb-drive), copy for example `memo.txt` to the root of the drive under the name `mem.txt`.
2. Eject, then start the radio normally: the memories are back.
3. **Remove `mem.txt`** from the drive afterwards. Otherwise it overwrites the same slots at **every** start, and your later changes are lost. Removing it does not undo what it already wrote.

Removing `user.txt` brings back the built-in station list.

### Standard install or clean install {#standard-vs-clean}

| | Standard (default) | Clean install |
|---|---|---|
| Erase first | no | **the whole flash** |
| Settings | reset | reset |
| Files on the USB drive | normally kept | **deleted** |
| When to use | always, first | only if the firmware misbehaves after a standard install |

A clean install is in **Advanced** at step 3. It is off by default and needs a **second confirmation** in the install window.

## File checks explained {#file-checks}

Before anything can be written, the flasher checks the file in your browser:

| Check | What it means |
|---|---|
| Archive opened safely | The ZIP is not too big, has few entries, no unsafe paths (`../`), and contains exactly one firmware `.bin`. |
| Merged ESP32-S3 image | The file starts with an ESP image header built for the ESP32-S3 (chip ID 9), not an application-only image meant for 0x10000. |
| Bootloader intact | The bootloader's checksum and appended SHA-256 digest are valid. |
| Partition table intact | The table at 0x8000 has a valid MD5 entry and an application partition at 0x10000. |
| Application intact | The application's checksum and SHA-256 digest are valid and it fits in its partition. |
| Written at 0x0 only | The image must be written at 0x0. Writing it at 0x10000 would leave the radio unbootable. |
| Matches the catalogue | The SHA-256 of the binary is a known release of the chosen variant. |
| Files on the USB drive are kept | The image ends before the FAT partition, so a standard install does not touch it. With the Bluetooth build, the flasher only adds two empty files to the drive's file list. |

### Installing an older release {#older-release}

You prefer an older release of Berndt's firmware, because it works better for your use or on your V1, V2 or V3? You can install it, as long as you still have the file (ZIP or `.bin`):

1. At step 2, click **Use my own file instead** and drop the file.
2. The flasher checks its structure, then compares its SHA-256 with the catalogue:
   - **known** (a release listed since December 2026): it is shown with its date, like the current one;
   - **unknown**: you see **Unknown file** and must tick **I understand the risk** to go on. Details just below.
3. Confirm and install as usual. Your radio's settings are reset (as with any install); the files on its USB drive are kept.

What is refused, whatever the version: an application-only `.bin` (meant for 0x10000), an image for another chip than the ESP32-S3, a damaged file, or one too big for the flash. This site does not host the older releases: the author no longer publishes them.

### Unknown files {#unknown-file}

A file that passes every structural check but whose SHA-256 is **not in the catalogue** is shown as **Unknown file**. It may be an **older release** of the author that you kept because it suits your use or your radio better (V1, V2, V3…), a newer release that has not been added to the catalogue yet, or a file that was modified. You can still install it after ticking **I understand the risk and want to use this unverified file**, but nobody has tested it with this flasher.

- The structural checks still apply: full ESP32-S3 image for address 0x0, intact bootloader, partition table and application, compatible size. An application-only `.bin` (meant for 0x10000) is refused.
- The author publishes no SHA-256 for his files, and his older releases are no longer online, so this site cannot check a release older than December 2026.
- Since December 2026, every release seen on the author's page stays in the catalogue, even after he replaces it. An older release downloaded from that date on is therefore **recognised** (no tick box), as long as the file has not been changed.
- With an unknown file, the flasher **does not add** `ble` and `noserial` (an older build may not use them). If your Bluetooth build needs them, create them by hand ([how](#ble-files)).

### Variant mismatch {#variant-mismatch}

If you chose "Without Bluetooth" and drop the Bluetooth build (or the opposite), the flasher shows the mismatch and blocks the install. Go back to step 1 or drop the right file.

## Variants and compatibility {#variants}

Berndt publishes two builds of the same firmware:

| | Without Bluetooth (recommended) | With Bluetooth (experimental) |
|---|---|---|
| Archive / binary | `targetTinySA.zip` / `targetRemoteNoBLE.bin` | `targetBLEtest.zip` / `targetBLEtest.bin` |
| CW and RTTY decoders | yes, **with an audio link to GPIO 11** (built in on the V4b, a [wire](#hardware-mods) otherwise) | yes, **with an audio link to GPIO 11** (built in on the V4b, a [wire](#hardware-mods) otherwise) |
| SSTV and WeFAX decoders | yes, **with the I2S microphone mod** | no |
| Audio spectrum and waterfall with peaks (I2S) | yes, **with the I2S microphone mod** | **no** (no I2S in this build) |
| USB serial remote control | yes | yes |
| Bluetooth LE serial remote control | no | yes |
| TinySA integration (experimental) | yes | yes |
| Free RAM | normal | very low, may be unstable |
| Power use | normal | higher while BLE is active |

### Why choose the Bluetooth build? {#why-ble}

The build **without Bluetooth** suits most people: keep it unless one of these three uses is the reason you want the radio.

| Use | What Bluetooth gives you |
|---|---|
| **Control the radio from a phone or tablet** | Send the radio the same serial commands as over USB, from a Bluetooth LE serial terminal app (the radio appears as a "Nordic UART" device), without a cable. |
| **Send command sequences** | Paste several commands at once (several lines) and the radio runs them one after the other, again without a cable. |
| **Rescue a radio with a worn or broken encoder** | Keep using the radio when its knob no longer works. **This is the author's main purpose for this build**: he calls it a rescue program for such radios. |

A bonus in all three cases: with no USB cable plugged in, reception is **not disturbed** by the computer while you control the radio.

What you give up in exchange (the author's own list):

- **No I2S**: no SSTV, no WeFAX, no audio spectrum, even with the [microphone mod](#i2s-mod).
- **Very little free memory**: the radio may be less stable, and the incoming command buffer is small (about 2,000 characters).
- **Higher power use** while Bluetooth is on (the radio's **Slow** mode still works).
- **Probably no further development**: the author says this build will likely not be developed further, because Bluetooth and future features may not fit together.
- Bluetooth LE is meant for small amounts of data and is easily disturbed with such small antennas: keep a USB cable at hand.

**In short:** choose Bluetooth only if you need wireless control or have a radio with a failing encoder. Otherwise keep the build without Bluetooth. You can switch at any time by installing the other build (settings and memories are reset each time, see [What gets erased](#what-is-erased)).

### Compatibility by radio {#compatibility}

{{catalog:compat}}

Both builds can be installed on every radio: the author states that his firmware runs on all these devices. The table only says **who has tested what**. It comes from the flasher's catalogue. Detecting an ESP32-S3 does not guarantee compatibility with every hardware revision.

### Which radios it runs on {#other-radios}

The author does **not** publish a list of brands or models. What he does say about the hardware his firmware is made for:

| Radio | What the author says | Tested |
|---|---|---|
| The original **ESP32-S3 + SI4732 pocket multiband receiver** (open-hardware design by Sunnygold, also called "Mini-Radio", the ATS Mini V1) | His **reference platform**: the firmware is written for this open V1 hardware, with the modifications described in [Hardware modifications](#hardware-mods). | both builds, by the author |
| **ATS Mini V2 and V3**, including AMNVOLT V3 units | He owns versions **V1 to V3**. He also decoded RTTY on a V3 with a modified high-impedance (hi-Z) antenna input. | both builds on the V3, by the author |
| **ATS Mini V4** | He has **no V4** and no official schematic. His firmware runs on it like on the others. | without Bluetooth: validated with this flasher; with Bluetooth: **works** according to a first test by the maintainer, not yet validated |
| **Compatible copies** of the open V1 hardware | The firmware is meant for the V1 hardware "and compatibles". He warns that long-term support for the commercial (AMNVOLT) iterations is not guaranteed. | not tested |

Another receiver is a reasonable candidate only if it matches the open V1 design:

- an **ESP32-S3** microcontroller with **at least 4 MB of flash** (the flasher checks both and refuses otherwise);
- an **SI4732** (or SI4735) radio chip;
- the same wiring as the V1: colour display of **320 × 170** pixels, rotary encoder with push button, audio amplifier and speaker;
- a **USB-C** port that shows up as the ESP32-S3's own USB serial port (`303a:1001`).

> [!WARNING]
> A receiver built around a **different microcontroller** (for example the classic ATS-20 / ATS-25 family, which use other chips) is **not** compatible: the flasher refuses anything that is not an ESP32-S3. A radio that has an ESP32-S3 but **different wiring** may start with a blank screen or a dead encoder. [Back up first](#backup): with a backup you can always go back.

### Bluetooth on the ATS Mini V4 {#ble-on-v4}

The Bluetooth build is offered on every radio, the V4 included, because the author's firmware runs on all of them. It has been developed and tested by the author **on V1 and V3**: he has never had a V4. On 15 December 2026 the maintainer installed it on his V4 with this flasher (`ble` and `noserial` created by the flasher), and **Bluetooth works**. That is a single first test: the other features of this build were not checked one by one, so it is not marked validated yet. It also leaves very little free memory. On a V4:

- [back up](#backup) first;
- follow [After installing the Bluetooth build](#ble-setup);
- if it misbehaves, install the build **without Bluetooth** again: USB keeps working, and that build is validated on a V4.

### Hardware modifications used by the author {#hardware-mods}

The firmware runs on an unmodified radio, but two features need a small hardware change. The author develops and tests with both, on V1 and V3, built with an older ESP32-S3 Arduino core; settings are tuned for exactly this setup, and a different sound path may need different parameters.

- **CW and RTTY decoders: a wire to GPIO 11.** So that the ESP32-S3 can hear the audio, a simple wire must connect **pin 8 of the audio amplifier IC** to **IO11** of the ESP32-S3. Without it, the decoders receive nothing. With it, tones around 1 kHz are detected from volume **30** upwards. The **ATS Mini V4b** already has this link from the factory: see [V4, V4a and V4b](#v4-revisions).
- **SSTV, WeFAX, the audio spectrum and its fast waterfall: the I2S microphone** (next section, build without Bluetooth only).

> [!WARNING]
> These are modifications inside the radio, at your own risk. The author documents them for the open V1 hardware. He has no V4 and no official V4 schematic, and he states that long-term support for the commercial (AMNVOLT) variants is not guaranteed.

### ATS Mini V4, V4a and V4b {#v4-revisions}

The V4 exists in three board revisions. They run the same firmware; they only differ in the audio link the CW and RTTY decoders need. According to Peter Neufeld (relayed by [Wellenplan](https://valentinvieriu.github.io/wellenplan/receivers/ats-mini-berndt/check-on-your-radio)):

| Revision | Audio link to GPIO 11 | CW and RTTY decoders |
|---|---|---|
| V4 | none | need a hardware change |
| V4a | resistor only | not documented |
| V4b | resistor and capacitor, from the factory | work without any change |

Sellers' listings mention the V4a from December 2025 and the V4b from January 2026, but old stock may ship under a newer name. The metal case hides the board, so the simplest way to know is a **1 kHz test**, without opening anything:

1. Start the radio normally and tune a strong AM station (for example around 17490 kHz in the daytime).
2. Switch to **USB** mode and tune **1 kHz lower**.
3. Open menu **20 Decoder** and choose **Tune/BL**, with the volume at **30** or more. Fine-tune with the BFO.
4. If the **backlight blinks or brightens** with the tone, the audio link exists: the decoders can work. If it never reacts, your radio has no link.

> [!WARNING]
> Do not modify a V4 based on the V1/V3 wiring: the boards differ. Another guide says the V4 decodes out of the box, which contradicts Neufeld's table. Trust the 1 kHz test on your own radio.

### The I2S microphone mod {#i2s-mod}

SSTV and WeFAX decoding, and the audio spectrum with its fast waterfall, need an **INMP441** I2S microphone wired to **GPIO 12, 13 and 14**, plus 3.3 V and GND, as described by the author on a V1. Without it these functions have no audio input. The Bluetooth build has no I2S at all, so none of them is available there, even with the microphone. Unshielded wires can disturb reception while an I2S decoder is running.

### After installing the Bluetooth build {#ble-setup}

Remember what this build cannot do: it has **no I2S**, so **no SSTV, no WeFAX and no audio spectrum**, even with the microphone mod, and very little free memory. The CW and RTTY decoders still work with the [GPIO 11 wire](#hardware-mods).

It needs a few extra steps, otherwise it will seem not to work:

1. The radio's USB drive needs two empty files (no extension) named **`noserial`** and **`ble`**. **The flasher creates them for you** right after the install, and the success screen confirms it. If it could not (the screen then says why), create them by hand ([how](#ble-files)). The author strongly recommends `noserial`, and found that after a fresh install Bluetooth could only be activated once **both** files were present, because so little memory is left.
2. With `ble` present, Bluetooth switches on by itself **30 seconds** after power-on, as long as you do not touch the encoder.
3. To switch it manually: **Backlight 43**, then a **long press on Freeze**. A grey BLE symbol appears and turns blue when a device is connected.
4. Connect with a Bluetooth LE serial terminal app (the radio behaves like a Nordic UART device). The usual serial commands work over Bluetooth.

> [!WARNING]
> Bluetooth LE is meant for small amounts of data and is easily disturbed with such small antennas. If you rely on it to control a radio with a broken encoder, keep a USB cable at hand: you can lock yourself out otherwise.

#### Create `ble` and `noserial` {#ble-files}

Only needed if the flasher could not create them (the success screen says so). Plug the radio in, then **hold the encoder while switching it on**: its USB drive appears on the computer (about 1.4 MB, often called **NO NAME**). Create the two empty files at the top of the drive, then eject the drive before unplugging. Files already there are not changed.

::: os
```powershell windows
# replace E: with the radio's drive letter (see File Explorer)
$d = "E:"
New-Item -ItemType File -Path "$d\ble", "$d\noserial" -Force
Get-ChildItem $d
```
```zsh macos
# the drive usually shows up as "NO NAME" in Finder; adjust if yours has another name
touch "/Volumes/NO NAME/ble" "/Volumes/NO NAME/noserial"
ls -l "/Volumes/NO NAME"
diskutil eject "/Volumes/NO NAME"
```
```fish linux
lsblk -o NAME,SIZE,LABEL,MOUNTPOINTS   # the radio's drive is the ~1.4 MB one
set d /run/media/$USER/XXXX-XXXX       # its mount point from the list (/media/$USER/… on Ubuntu)
touch $d/ble $d/noserial
ls -l $d
sync
```
```bash linux
lsblk -o NAME,SIZE,LABEL,MOUNTPOINTS   # the radio's drive is the ~1.4 MB one
d=/run/media/$USER/XXXX-XXXX           # its mount point from the list (/media/$USER/… on Ubuntu)
touch "$d/ble" "$d/noserial"
ls -l "$d"
sync
```
:::

Without a terminal: in the file manager, create a new empty text file, name it `ble` (remove the `.txt`), then do the same for `noserial`. On Windows, turn on **View → File name extensions** first, so the hidden `.txt` does not stay.

## Firmware releases {#releases}

{{catalog:releases}}

The release names are the author's own words. This project never invents version numbers: Berndt identifies his builds by date and description.

### Release statuses {#statuses}

1. **Detected**: a new file or hash was found on the author's page.
2. **Pending validation**: the archive passed the automatic checks and waits for a test on real hardware.
3. **Validated**: installed and tested by hand on real hardware.

The flasher offers the latest **validated** build of each variant. When the author replaces his file, the old one can no longer be served: it is marked **no longer served by the author** (still recognised by its SHA-256), and the new build is offered while it waits for its hardware test. The two variants are tracked separately.

### Be told about new versions {#notifications}

Three ways, all optional. Pick the one that suits you, or none: the flasher works the same either way. Nothing is announced before the new build is checked and published here.

> [!TIP]
> **No cookies, ever.** None of these options asks you to accept a cookie, and the site does not use any. GitHub only knows what you choose to follow with your own account; a feed reader only downloads a public list of versions, like any visitor; the badge is a note kept by your own browser, which never leaves your computer. No account is needed for the feed or the badge.

| Option | How it reaches you | What you need | What is shared |
|---|---|---|---|
| GitHub Releases | E-mail or GitHub app, sent by GitHub | A free GitHub account | Nothing with this site; GitHub knows you follow the project |
| Atom feed | Your feed reader checks the list from time to time | Any RSS/Atom reader | Nothing: the reader fetches a public file |
| Badge on the page | Shown when you come back to the flasher | Nothing | Nothing: the note stays in your browser |

**On GitHub.** On the [project page](https://github.com/Pierre747/ats-mini-berndt-web-flasher), click **Watch**, then **Custom**, tick **Releases** and click **Apply**. GitHub then tells you about each new version (by e-mail or in its app, depending on your GitHub notification settings). You need a free GitHub account. Each [release](https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases) lists the builds, their SHA-256 and a link to the flasher. The firmware files are never attached on their own. The [Android app](#android-app) and the [offline kit](#offline-kit) have releases of their own, named **Android app & offline kit**, one for each new build (new firmware or new flasher), with links to how to use them: watching Releases also tells you about those.

**In a feed reader.** Add this address to your RSS/Atom reader (Feedly, Inoreader, NetNewsWire, Thunderbird…):

**`https://ats-mini-berndt-web-flasher.netlify.app/releases.atom`**

Most readers also find it by themselves if you give them the flasher's address.

**On the flasher itself.** After a verified install, your browser keeps a tiny note of the build you installed. On your next visit, if a newer build of the same variant is available, a small **New version since your last flash** badge appears at the top; click it to install. The note stays in your browser (localStorage): it is not a cookie, it is never sent to anyone, and clearing the site's data removes it.

## Backup and restore {#backup}

> [!IMPORTANT]
> A backup contains your firmware, your settings and your files. Keep it on your computer and on a second drive. **Never upload it** to GitHub or any other server.

### Backup from the browser {#web-backup}

At step 3, connect the radio. Under the radio's name, a discreet line offers **Keep a copy of your radio first** (it disappears once a backup is made or the install is done); the same backup is always in **Advanced → Back up the whole flash**. The flasher:

1. reads the whole flash (4, 8 or 16 MB depending on your radio),
2. asks the chip to compute the MD5 of the same range and compares it with what was received,
3. saves the file to your **Downloads** folder as `ats-mini-backup-<MAC>-<date>.bin`, with a small `.sha256` file next to it (the same format as `sha256sum`), and shows its SHA-256.

The browser may ask once whether this site may **download several files**: allow it, otherwise the `.sha256` file is not saved. Keep both files together, on your computer and on a second drive.

The web backup is still marked **experimental**: a first test on an ATS Mini V4 was byte-exact on the known firmware areas, and the comparison with a command-line backup is in progress. Keep a [command-line backup](#cli-backup) as your reference.

### Backup with esptool (command line) {#cli-backup}

These commands only **read** the flash, except [Restore](#restore). They use Espressif's official tool, **esptool 5.7.0**. Pick your system once with the switch above any command: every block on the page follows.

#### 1. Install esptool {#install-esptool}

::: os
```powershell windows
py -m pip install --user pipx
py -m pipx ensurepath          # then close and reopen the terminal
pipx install esptool==5.7.0
esptool version                # must print 5.7.0
```
```zsh macos
brew install pipx
pipx ensurepath                # then close and reopen the terminal
pipx install esptool==5.7.0
esptool version                # must print 5.7.0
```
```fish linux
sudo pacman -S --needed python-pipx   # Arch / CachyOS
pipx ensurepath                       # then close and reopen the terminal
pipx install esptool==5.7.0
esptool version                       # must print 5.7.0
```
```bash linux
sudo apt install pipx            # Debian / Ubuntu  (Fedora: sudo dnf install pipx)
pipx ensurepath                  # then close and reopen the terminal
pipx install esptool==5.7.0
esptool version                  # must print 5.7.0
```
:::

On Windows, install Python first if `py` is not found: `winget install -e --id Python.Python.3.13`, or the installer from python.org. On macOS, install [Homebrew](https://brew.sh) first if `brew` is not found.

#### 2. Find the port {#find-port}

Plug in the radio, **switch it on**, then:

::: os
```powershell windows
Get-PnpDevice -Class Ports -PresentOnly | Select-Object FriendlyName   # look for a COM port such as "USB Serial Device (COM5)"
$env:ATS_PORT = "COM5"                                               # adjust to your port
```
```zsh macos
ls /dev/cu.usbmodem*                     # for example /dev/cu.usbmodem1101
export ATS_PORT=/dev/cu.usbmodem1101     # adjust to your port
```
```fish linux
ls -l /dev/serial/by-id/          # look for "Espressif" or "USB_JTAG_serial_debug_unit"
set -gx ATS_PORT /dev/ttyACM0     # adjust to your port
```
```bash linux
ls -l /dev/serial/by-id/          # look for "Espressif" or "USB_JTAG_serial_debug_unit"
export ATS_PORT=/dev/ttyACM0      # adjust to your port
```
:::

#### 3. Read the chip and the real flash size {#flash-id}

::: os
```powershell windows
esptool --chip esp32s3 --port $env:ATS_PORT flash-id
```
```zsh macos
esptool --chip esp32s3 --port "$ATS_PORT" flash-id
```
```fish linux
esptool --chip esp32s3 --port $ATS_PORT flash-id
```
```bash linux
esptool --chip esp32s3 --port "$ATS_PORT" flash-id
```
:::

Note `Chip type`, `Features`, `MAC` and above all **`Detected flash size`** (4MB, 8MB or 16MB). Units differ: do not assume.

#### 4. Read the whole flash {#read-flash}

::: os
```powershell windows
$dir = "$HOME\Downloads\ats-mini-backups"
New-Item -ItemType Directory -Force $dir | Out-Null
$env:ATS_BACKUP = "$dir\ats-mini-full-$(Get-Date -Format yyyyMMdd-HHmmss).bin"
esptool --chip esp32s3 --port $env:ATS_PORT read-flash 0 ALL $env:ATS_BACKUP
```
```zsh macos
mkdir -p ~/Downloads/ats-mini-backups
export ATS_BACKUP=~/Downloads/ats-mini-backups/ats-mini-full-$(date +%Y%m%d-%H%M%S).bin
esptool --chip esp32s3 --port "$ATS_PORT" read-flash 0 ALL "$ATS_BACKUP"
```
```fish linux
mkdir -p ~/Downloads/ats-mini-backups
set -gx ATS_BACKUP ~/Downloads/ats-mini-backups/ats-mini-full-(date +%Y%m%d-%H%M%S).bin
esptool --chip esp32s3 --port $ATS_PORT read-flash 0 ALL $ATS_BACKUP
```
```bash linux
mkdir -p ~/Downloads/ats-mini-backups
export ATS_BACKUP=~/Downloads/ats-mini-backups/ats-mini-full-$(date +%Y%m%d-%H%M%S).bin
esptool --chip esp32s3 --port "$ATS_PORT" read-flash 0 ALL "$ATS_BACKUP"
```
:::

`ALL` reads the whole detected size. A 16 MB flash takes about 75 seconds over USB.

#### 5. Check the backup {#check-backup}

::: os
```powershell windows
(Get-Item $env:ATS_BACKUP).Length                         # 4194304, 8388608 or 16777216
(Get-FileHash -Algorithm SHA256 $env:ATS_BACKUP).Hash.ToLower() | Tee-Object "$env:ATS_BACKUP.sha256"
esptool --chip esp32s3 --port $env:ATS_PORT verify-flash 0 $env:ATS_BACKUP   # read-only, MD5 computed on the chip
esptool --chip esp32s3 image-info $env:ATS_BACKUP                         # must start with a valid ESP32-S3 bootloader
```
```zsh macos
stat -f %z "$ATS_BACKUP"                                              # 4194304, 8388608 or 16777216
shasum -a 256 "$ATS_BACKUP" | tee "$ATS_BACKUP.sha256"
esptool --chip esp32s3 --port "$ATS_PORT" verify-flash 0 "$ATS_BACKUP"   # read-only, MD5 computed on the chip
esptool --chip esp32s3 image-info "$ATS_BACKUP"                        # must start with a valid ESP32-S3 bootloader
```
```fish linux
stat -c %s $ATS_BACKUP                                               # 4194304, 8388608 or 16777216
sha256sum $ATS_BACKUP | tee $ATS_BACKUP.sha256
esptool --chip esp32s3 --port $ATS_PORT verify-flash 0 $ATS_BACKUP   # read-only, MD5 computed on the chip
esptool --chip esp32s3 image-info $ATS_BACKUP                        # must start with a valid ESP32-S3 bootloader
```
```bash linux
stat -c %s "$ATS_BACKUP"                                                 # 4194304, 8388608 or 16777216
sha256sum "$ATS_BACKUP" | tee "$ATS_BACKUP.sha256"
esptool --chip esp32s3 --port "$ATS_PORT" verify-flash 0 "$ATS_BACKUP"   # read-only, MD5 computed on the chip
esptool --chip esp32s3 image-info "$ATS_BACKUP"                        # must start with a valid ESP32-S3 bootloader
```
:::

`verify-flash` must end with `Verification successful`. Then copy the `.bin` and the `.sha256` to a second drive.

### Restore a backup {#restore}

> [!CAUTION]
> Restoring **rewrites the whole flash**. Only restore **your own** backup, taken from **this** radio.

#### From the browser {#web-restore}

1. On the first screen, click **Restore a backup** under the firmware choice (it is also in **Advanced** at the install step).
2. Plug in and switch on the radio, click **Connect** and pick its port.
3. Click **Choose the backup** and select the `.bin` **and** its `.sha256` together (hold Ctrl, or ⌘ on a Mac).
4. The flasher refuses the file if it is not exactly the size of this radio's flash, does not start with a valid ESP32-S3 bootloader and partition table, or does not match its `.sha256`. If the name shows another radio's MAC address, it warns you and asks you to tick a box.
5. A confirmation window shows the file, its SHA-256 and the radio. Tick **I understand that everything on the radio is replaced**, then **Restore now**.
6. The bar shows the writing, then **Checking the whole flash (MD5)**: this can take up to two minutes with no visible progress. Do **not** unplug the radio.
7. **Backup restored** appears with the MD5 checked over the whole flash. Switch the radio off and on.

Tested on an ATS Mini V4 (16 MB) on 2026-12-15 from a computer; not yet tested from a phone. The command line below remains a fallback.

#### With esptool (command line) {#cli-restore}

Open a terminal in which `ATS_PORT` and `ATS_BACKUP` are set (steps 2 and 4), or set them again to your port and backup file. For a backup made in the browser, first go to the folder that holds it (`cd` to your Downloads folder): its `.sha256` file names the backup without a folder.

::: os
```powershell windows
$expected = ((Get-Content "$env:ATS_BACKUP.sha256" -Raw).Trim() -split '\s+')[0].ToLower()
$actual = (Get-FileHash -Algorithm SHA256 $env:ATS_BACKUP).Hash.ToLower()
if ($expected -eq $actual) { "OK" } else { "MISMATCH - do not restore" }   # must print "OK"
esptool --chip esp32s3 --port $env:ATS_PORT write-flash --flash-size keep 0 $env:ATS_BACKUP
```
```zsh macos
shasum -a 256 -c "$ATS_BACKUP.sha256"    # must print "OK"
esptool --chip esp32s3 --port "$ATS_PORT" write-flash --flash-size keep 0 "$ATS_BACKUP"
```
```fish linux
sha256sum -c $ATS_BACKUP.sha256    # must print "OK"
esptool --chip esp32s3 --port $ATS_PORT write-flash --flash-size keep 0 $ATS_BACKUP
```
```bash linux
sha256sum -c "$ATS_BACKUP.sha256"    # must print "OK"
esptool --chip esp32s3 --port "$ATS_PORT" write-flash --flash-size keep 0 "$ATS_BACKUP"
```
:::

`write-flash` verifies the written data automatically ("Hash of data verified"). Switch the radio off and on. Restoring also brings back the settings and files as they were at backup time.

## Browsers and computers {#browsers}

On a computer the flasher uses **Web Serial**; on Android it uses **WebUSB**. Only some browsers support them:

| Browser | Works |
|---|---|
| Chrome, Edge, Chromium, Opera (desktop, version 89+) | yes |
| Brave and other Chromium-based browsers | may have Web Serial turned off; not tested |
| Firefox, Safari | no |
| Browsers on iPhone and iPad | no |
| Chrome on Android (WebUSB) | yes, see [Flash from an Android phone](#android) |
| Other browsers on Android | not tested |

The page must be served over **HTTPS** (or `localhost` during development).

- **Windows 10/11**: no driver needed; the radio appears as a COM port.
- **macOS**: no driver needed; the port is `/dev/cu.usbmodem…`.
- **Linux**: no driver needed, but your user must be allowed to open the port ([below](#serial-port)).
- **ChromeOS**: works in Chrome.

### The radio's serial port on Windows, macOS and Linux {#serial-port}

The radio uses the ESP32-S3's native USB (ID `303a:1001`). No driver is needed on any system. In Chrome's port list it is usually called **USB JTAG/serial debug unit**; unplug the radio and the entry that disappears is the right one.

| System | Port name | Access |
|---|---|---|
| Windows 10/11 | `COM3`, `COM4`… | open to any user |
| macOS | `/dev/cu.usbmodem…` | open to the logged-in user |
| Linux | `/dev/ttyACM0` | your user must be in the port's group (below) |

Check that the computer sees the radio (plugged in and switched on):

::: os
```powershell windows
# lists the radio's COM port (Espressif USB ID 303A)
Get-CimInstance Win32_PnPEntity | Where-Object { $_.PNPDeviceID -like '*VID_303A*' } | Select-Object Name
```
```zsh macos
ls /dev/cu.usbmodem*
```
```fish linux
ls -l /dev/ttyACM*               # also shows the owning group
```
```bash linux
ls -l /dev/ttyACM*               # also shows the owning group
```
:::

If nothing is listed, it is a cable or power issue, not an access issue: see [The port does not appear at all](#no-port).

#### Linux: permissions {#linux-permissions}

On Linux, the group that owns the port depends on your distribution:

| Distribution | Group |
|---|---|
| Arch Linux, CachyOS, Manjaro, EndeavourOS | `uucp` |
| Debian, Ubuntu, Linux Mint, Fedora, openSUSE | `dialout` |

::: os
```text windows
Nothing to do on Windows: any user can open the radio's COM port.
```
```text macos
Nothing to do on macOS: the port /dev/cu.usbmodem… is open to the logged-in user.
```
```fish linux
sudo usermod -aG uucp $USER      # Arch Linux, CachyOS, Manjaro
sudo usermod -aG dialout $USER   # Debian, Ubuntu, Mint, Fedora
# log out and back in, then check:
groups | string match -r 'uucp|dialout'
```
```bash linux
sudo usermod -aG uucp "$USER"    # Arch Linux, CachyOS, Manjaro
sudo usermod -aG dialout "$USER" # Debian, Ubuntu, Mint, Fedora
# log out and back in, then check:
groups | grep -E 'uucp|dialout'
```
:::

> [!WARNING]
> Do **not** use `chmod 666` or a udev rule with `MODE="0666"`: that would let every user and every service on the machine open the port.

#### Every system: one program at a time {#port-busy}

Only one program can use the port at a time, on Windows ("Access denied"), macOS ("Resource busy") and Linux alike. Close any serial terminal (Arduino IDE, CoolTerm, PuTTY, `screen`, `minicom`, another browser tab) before connecting.

## Troubleshooting {#troubleshooting}

| Message | What to do |
|---|---|
| Web Serial is not available in this browser | Use desktop Chrome, Edge, Chromium or Opera, or Chrome on Android ([details](#browsers)). |
| Web Serial needs a secure page | Open the flasher over `https://`. |
::: if hosted
| The firmware could not be downloaded | Check your internet connection and click **Get the firmware**. If it keeps failing, use **Use my own file instead** with the ZIP from the author's page. |
| The downloaded file does not match the catalogue / does not have the expected size | The file was changed or damaged on the way: it is refused and nothing is written. Reload the page and try again. If it persists, report it on GitHub. |
::: endif
::: if user-supplied
| Chrome says the download is insecure | The author's site uses HTTP. Choose **Keep** in the downloads list; the file is verified by SHA-256 afterwards. |
::: endif
| No serial port was selected | Click Connect again and choose the port in the list. If the list is empty, see "The radio did not answer". |
| The serial port could not be opened | Another program is using the port: close serial terminals, the Arduino IDE or another tab. On Linux check [permissions](#linux-permissions). |
| The radio did not answer within 25 seconds | Usually the **wrong port**: you picked a port with no radio behind it (Bluetooth, another device). The flasher gives up after 25 s, frees the port and Back works again. Click Connect and choose the radio's port (often “USB JTAG/serial debug unit”; unplug the radio to see which entry disappears). Then check it is switched ON with a data cable. |
| The radio did not answer | Is the radio **switched ON**? Is the cable a **data** cable? Try another USB port. If it still fails, force download mode ([Recovery](#recovery)). |
| The connected device is not an ESP32-S3 | You picked the wrong port, or this is not an ATS Mini. Installation is blocked on purpose. |
| The flash size could not be detected | Installation is blocked for safety. Unplug, switch the radio off and on, and try again. |
| The flash memory is too small | This image needs at least 4 MB of flash. |
| The written data does not match the file | Do not unplug the radio. Install again. If it keeps failing, try another cable or port. |
| The USB connection was lost | Reconnect and install again. If the radio does not start, see [Recovery](#recovery). |
| This is an application-only image meant for 0x10000 | You dropped an app-only file (only possible with **Use my own file instead**). Use the merged image from Berndt's ZIP. |
| SHA-256 is not in the catalogue | See [Unknown files](#unknown-file). |
| Several .bin files were found | The archive is not the author's original ZIP. Drop the `.bin` itself, or download the ZIP again. |
| The steps stay highlighted on "Switch the radio ON" | The radio is not connected yet. Switch it on, click **Connect** and pick its port; the highlight moves on once the chip answers. |
| No install number under "Done!" | The counter could not be reached (offline, blocked by an extension). The browser console (F12, Console tab) says why, on a line starting with "Install counter". This does not affect the install, which was verified by MD5. |

> [!TIP]
> **Do not reinstall to fix a settings problem.** If the radio behaves oddly after a correct install (memories that keep coming back, settings that change on their own), the cause is usually an import file left on its USB drive. Remove `mem.txt`, `setting.txt` or `user.txt` ([details](#import-memories)) and restart normally.

### The port does not appear at all {#no-port}

1. Make sure the radio is **switched on** after plugging the cable.
2. Try another cable: charge-only cables are very common.
3. Try another USB port, directly on the computer rather than through a hub.
4. On Linux, run `ls -l /dev/ttyACM*` with the radio plugged in and on. If nothing appears, it is a cable or hardware issue, not a permission issue.

## Recovery {#recovery}

The ESP32-S3 **boot ROM cannot be overwritten**: a radio that no longer starts after an interrupted install can almost always be flashed again.

1. Unplug the radio, plug it back, switch it on and install again.
2. If it is not detected and your board has **BOOT** and **RESET** buttons (the case must be opened), hold **BOOT** while pressing **RESET** or plugging in USB. The chip then starts in download mode and the flasher can connect.
3. Restore your [backup](#restore), or install the firmware again.
4. If the radio's USB drive misbehaves after an install, the author recommends formatting it from the computer. Its files are lost but the firmware is not affected.
5. **No BOOT/RESET buttons?** The ESP32-S3 has no separate serial chip, so if the firmware does not start, the port may not answer. You can try to force a reset or download mode without opening the case by toggling the **DTR** and **RTS** lines from a serial terminal program (for example Serial USB Terminal on Android, or any terminal on a computer that lets you switch DTR/RTS).
6. **The USB drive no longer appears.** The author's repair procedure uses a special image, `targetDRIVE.bin`, from his page: erase the whole flash, write `targetDRIVE.bin` at 0x0, switch on and let the radio run more than 10 seconds, switch off, then hold the encoder while switching on (the screen reads **USB DRIVE no files**), switch off and on again, then hold the encoder while switching on once more: the screen now reads **USB DRIVE test.txt file present**. Then install the firmware again. This image is not in our catalogue, so the flasher will show it as an unknown file.
7. **Going back to an earlier build.** The author also offers the previous build as a fallback (`targetSEEK.zip`, built on 21 February 2026) and a legacy firmware from May 2025 on his page. They are not in our catalogue either.

## Flash from an Android phone {#android}

The flasher also works on an **Android** phone or tablet, in **Chrome**, with no app to install. On a phone it talks to the radio over **WebUSB** instead of Web Serial, with the same checks: chip, flash size and MD5.

1. Connect the radio to the phone with a **USB-C OTG** adapter or a USB-C to USB-C **data** cable, then switch the radio on.
2. Open the flasher in **Chrome**. The badge at the top reads **USB available (Android)**.
3. Follow the same steps as on a computer. When you tap **Connect**, Chrome lists the USB devices: choose the radio (**USB JTAG/serial debug unit**) and allow access.
4. Backups are saved in the phone's **Downloads** folder.

> [!NOTE]
> Tested with an ATS Mini V4 (no-Bluetooth build) and, by the author, with a V3S (Bluetooth build) on a Redmi Note 13 with Android 14. Other Android browsers have not been tested. On an iPhone or iPad there is no way to flash the radio.

### The Android app: no internet, no Google {#android-app}

For a phone that must flash **anywhere, with no network at all**, there is also an **Android app**: the same flasher, with the author's two current firmware files inside (unmodified, with his permission, checked by SHA-256 again before every install). It is a **complete offline app**: nothing to fetch, ever, once it is on the phone.

> [!TIP]
> This app is mainly meant for **adventurers and preppers**: expeditions, remote places, blackouts, emergencies. At home with internet, the [web flasher](https://ats-mini-berndt-web-flasher.netlify.app/) does the same job with nothing to install.

- **No internet permission.** Android itself prevents the app from going online: it cannot send or receive anything. The documentation and guestbook links open your browser.
- **No Google.** No Play Store, no Google services, no tracking, no ads. It is only published here, on GitHub, with its source code.
- **Signed and verifiable.** Each version comes with its SHA-256 and is signed with the project's own key. Anyone can [rebuild it from the source](#apk-build) and check that it is the same app.

1. On the phone, download [ats-mini-berndt-flasher.apk](https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases/latest/download/ats-mini-berndt-flasher.apk) (also listed with its SHA-256 on the [releases page](https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases/latest)).
   If the download stays stuck at 100% (common in a browser tab opened from another app, such as a chat or mail app), the file is usually already there: look in **Files**, **Downloads**. Otherwise open the link in the browser itself (**⋮**, then **Open in Chrome** or **Open in Brave**) and download it again.
2. Open it from the download notification or the **Files** app and install it. Android shows a few warnings on the way: they are expected for any app that does not come from the Play Store. [Step by step below](#android-app-install).
3. Connect the radio with a **USB-C OTG** adapter or a USB-C to USB-C **data** cable, open **ATS Flasher** and flash as usual. When you tap **Connect**, Android asks whether **ATS Flasher** may access the radio: tap **OK**. It may ask again after each unplugging, or not at all if it remembers your answer: both are normal. Backups are saved in **Downloads**.

   ![Android asks whether ATS Flasher may access the radio: tap OK](assets/android-usb-access-en.webp)

> [!NOTE]
> Plugging the radio in does not open **ATS Flasher** by itself, on purpose. But if another USB app is installed on the phone (a serial terminal, a mesh radio app…), Android may now and then offer to open **that** app when you plug the radio in. Tap **Cancel**, without ticking **Always open**, then open **ATS Flasher** yourself and tap **Connect**.
>
> ![Another app offers to handle the radio: tap Cancel](assets/android-usb-other-app-en.webp)

#### Installing step by step: the expected warnings {#android-app-install}

Android protects you from apps found on the internet, so it asks you to confirm a few times. These screens are normal for an app published outside the Play Store, such as this one. The wording and look vary a little from one phone to another; the pictures below are English redrawings of real screens met on a test phone.

1. **Allow this source, once.** The first time, Android says that, for your security, your phone is not allowed to install unknown apps from this source (the browser or **Files**). Tap **Settings**, turn on **Allow from this source**, then go back.

   ![Permission required: tap Settings, then allow this source](assets/android-install-1-source-en.webp)

2. **Install.** The installation screen comes back: tap **Install**.

   ![Install this app? Tap Install](assets/android-install-2-install-en.webp)

3. **Play Protect: install without scanning.** Google's Play Protect then recommends a scan, simply because Google has never seen this app. Tap **More details** to unfold the window, scroll down if needed, then tap **Install without scanning**.

   ![Play Protect recommends a scan: tap More details, then Install without scanning](assets/android-install-3-play-protect-en.webp)

   Do not choose **Scan app**: the scan needs Google's servers and, with this app, it always ends with **Couldn't finish scan, check your internet connection and try again**, even when the phone is online. If that happens, tap **Cancel and don't install**, then open the APK again and choose **Install without scanning**.

   ![The scan always fails with a false internet error](assets/android-install-4-scan-failed-en.webp)

4. The app appears as **ATS Flasher**. You can turn **Allow from this source** off again in the settings if you like.

> [!TIP]
> Why trust it anyway? The app has **no internet permission** (Android shows it in **App info**, **Permissions**: there is none to grant except USB access), its source code is public, and its signature can be [checked](#android-app). Nobody else can publish an update to it.

> [!NOTE]
> The app does not update itself (it has no internet). A new version is published for every new firmware and every change of the flasher: download it again and install it over the old one. Android refuses an update signed by anybody else, which protects you from a fake.
>
> To be told about new versions and install them in one tap, use **Obtainium**: see [Updates with Obtainium](#android-app-updates).

> [!TIP]
> To check the download on a computer, compare its SHA-256 with the `.sha256` file of the release, as for the [offline kit](#offline-kit) (`Get-FileHash`, `shasum -a 256` or `sha256sum` on `ats-mini-berndt-flasher.apk`). On the phone, the free app **AppVerifier** (F-Droid) shows the signing certificate's SHA-256. It must be, for every version:
>
> `8632500972f84f8161488148bb7d01601c0ad9a35536219bccbe904472e449f7`

> [!IMPORTANT]
> Google has announced that certified Android phones will gradually refuse apps from developers not registered with Google (from September 2026 in Brazil, Indonesia, Singapore and Thailand, worldwide from 2027). Where this applies, Android offers an **advanced flow** for experienced users (a one-time setting, with a waiting time) and installing from a computer with **ADB** keeps working. The web flasher in Chrome is not affected.

#### Updates with Obtainium {#android-app-updates}

**Obtainium** is a free, open-source app that follows GitHub releases directly: no store, no account, no Google. Every new build of the app (new firmware or new flasher) is published as a release of its own, named **Android app & offline kit · r…**, where the number is the app's version code (also shown in **App info**, at the end of the version, for example `0.1.0-r101`). Obtainium sees each one.

1. Install Obtainium from [its GitHub page](https://github.com/ImranR98/Obtainium) (or from IzzyOnDroid).
2. On the phone, tap the badge below. Obtainium opens with the flasher already set up (only the app releases, only `ats-mini-berndt-flasher.apk`): tap **Add**. Nothing to type.

<p class="store-badge"><a href="obtainium://app/%7B%22id%22%3A%22io.github.pierre747.atsflasher%22%2C%22url%22%3A%22https%3A%2F%2Fgithub.com%2FPierre747%2Fats-mini-berndt-web-flasher%22%2C%22author%22%3A%22Pierre747%22%2C%22name%22%3A%22ATS%20Mini%20Berndt%20Flasher%22%2C%22additionalSettings%22%3A%22%7B%5C%22includePrereleases%5C%22%3Afalse%2C%5C%22fallbackToOlderReleases%5C%22%3Atrue%2C%5C%22filterReleaseTitlesByRegEx%5C%22%3A%5C%22%5EAndroid%20app%5C%22%2C%5C%22apkFilterRegEx%5C%22%3A%5C%22ats-mini-berndt-flasher%5C%5C%5C%5C.apk%24%5C%22%2C%5C%22versionDetection%5C%22%3Afalse%7D%22%7D"><img src="assets/obtainium-badge.webp" alt="Get it on Obtainium" width="161" height="48"></a></p>

The badge is a direct `obtainium://` link: no web page in between, nothing is sent anywhere. It only works on a phone where Obtainium is installed (step 1).

If nothing happens (Obtainium not installed or too old, or a browser that blocks such links), add it by hand: in Obtainium, tap **Add App**, paste `https://github.com/Pierre747/ats-mini-berndt-web-flasher`, tap **Add**, and pick `ats-mini-berndt-flasher.apk` if asked.

Obtainium then checks for new releases from time to time, tells you when one is out, and installs it over the old one in one tap. Android still checks that the update is signed with the same key as the installed app.

> [!NOTE]
> The repository also publishes one release per **firmware** version (named **Firmware …**), without any file. The app releases are always published after them, so the newest release is always the app's. The badge already filters on that title; by hand, the release title filter `^Android app` does the same.

### Another way: the author's two-app method {#android-apps}

Once [prepared for offline use](#offline), or with the [Android app](#android-app), the flasher works without internet on a phone too. The author describes another way, which also works anywhere once the apps and the file are on the phone, with two apps and a **USB-C OTG** cable. It does not have this flasher's checks, so read [What gets erased](#what-is-erased) first.

1. Install **Serial USB Terminal** (Kai Morich) and **ESP32_Flash** from the Play Store.
2. Get the ZIP from the author's download section and unzip the `.bin` into the folder Serial USB Terminal created in Downloads (a file manager such as Total Commander does it).
3. In Serial USB Terminal, before connecting: Settings, then set **Flow control** to DTR/DSR or RTS/CTS.
4. Connect, then use the two line buttons (DTR/RTS) until the radio waits in **download mode**. Alternatively, open the radio and use its BOOT/RESET buttons.
5. Disconnect, open **ESP32_Flash**, choose **ESP32-S3**, set **Bootloader Auto** to **OFF**, select the `.bin` and enter **0x0000** as the address.
6. Tap **Flash** and wait patiently for the messages. Then switch the radio off and on.

> [!IMPORTANT]
> Use the address **0x0000** only, as for every install of this firmware.

## Use it without internet {#offline}

Once prepared, the flasher works **with no network at all**: in the field, in airplane mode, in the middle of Nevada. The page and this documentation are kept in your browser.

::: if hosted
The author's two firmware files, already checked by SHA-256, are kept too: about 3 MB in all.
::: endif

> [!TIP]
> Three ways, pick one: the installed flasher (below, computer or Android), the [offline kit](#offline-kit) (one file on a USB stick, computer), or the [Android app](#android-app) (phone, no internet permission at all).
::: if user-supplied
> [!NOTE]
> The firmware is not stored by the flasher: keep the author's ZIP on your computer or phone, then drop it on step 2 as usual.
::: endif

### Prepare it while you still have internet {#offline-prepare}

1. Open the flasher once in **Chrome, Edge, Chromium or Opera** on a computer, or **Chrome** on Android.
2. Wait a few seconds: everything is stored in the background.
3. Recommended: under the firmware choice, in the **No network out there?** box, click **Install**, on a computer as on Android. If it does not show, use the browser's own menu: **⋮** then **Install app** (or **Add to Home screen**). The flasher gets its own icon and window, and the browser keeps its files for good.
4. Check it: switch to airplane mode and open the flasher from its icon. The **Works offline** badge shows that everything is stored.

> [!TIP]
> Do it **before** you leave, while you still have internet.

### Once the app is installed {#offline-installed}

> [!NOTE]
> **This is expected, not a bug.** Once the app is installed, the **Install** box under the firmware choice no longer appears: the browser only offers to install an app that is not installed yet. The **Works offline** badge at the top of the page shows that everything is in place.

- The app and the usual address of the site **share the same stored files**. Opened from its icon or from a normal browser tab, the flasher works without network either way, and both get updates at the same time.
- With internet, a browser tab shows the latest version of the site straight away; the app does too.
- Chrome may offer to **Open in app** (an icon in the address bar on a computer, or an entry in the **⋮** menu on Android). Either choice is fine.
- To get the **Install** box back, uninstall the app (on Android: long-press its icon, then **Uninstall**; on a computer: open the app, **⋮** menu, **Uninstall**).

### Updates {#offline-updates}

Each time you open the flasher with internet, it quietly gets the newest version and the newest firmware in the background, all at once, then uses them from the next opening. The previous version is kept until then, so an update never leaves you without a working flasher.

If the network is slow when you open it, the flasher starts from the stored copy straight away and downloads the new version meanwhile. A small **Update ready · Reload** badge then appears at the top: click it to use the new version (it is never offered during an install). If you ignore it, the new version is used at the next opening anyway.

### Offline kit: one file on a USB stick {#offline-kit}

For a computer that has never seen the flasher, or one that never goes online: the **offline kit** is the whole flasher in **one HTML file** (about 2 MB), with the author's two current firmware files inside (unmodified, with his permission). Copy it to a USB stick, then **double-click** it on any computer with **Chrome, Edge, Chromium or Opera**. No installation, no network, nothing sent anywhere.

1. Download [ats-mini-berndt-flasher-offline.html](https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases/latest/download/ats-mini-berndt-flasher-offline.html) (also listed with its SHA-256 on the [releases page](https://github.com/Pierre747/ats-mini-berndt-web-flasher/releases/latest)).
2. Optional but wise: check that the file is intact. The command prints a SHA-256 that must match the `.sha256` file of the release.

::: os
```powershell windows
Get-FileHash .\ats-mini-berndt-flasher-offline.html -Algorithm SHA256
```
```zsh macos
shasum -a 256 ats-mini-berndt-flasher-offline.html
```
```fish linux
sha256sum ats-mini-berndt-flasher-offline.html
```
```bash linux
sha256sum ats-mini-berndt-flasher-offline.html
```
:::

3. Open it in Chrome or Edge (right-click, **Open with**, if another browser opens by default), and flash as usual.

> [!NOTE]
> The kit is rebuilt automatically for every new firmware and every change of the flasher. It does not update itself: download it again now and then. The documentation and guestbook links open the website, so they need internet.

### Good to know {#offline-limits}

- The **guestbook** and the **install counter** need internet. Offline, the guestbook link brings you back to the flasher, and the install is simply not counted.
- Clearing the browser's data for this site removes the stored files. An installed flasher is protected from automatic clean-up.
- A file you pick yourself (**Use my own file instead**) works offline too: it never leaves your device anyway.
- Firefox, Safari and the iPhone cannot flash the radio, online or offline (see [Browsers and computers](#browsers)).
- The kit and the Android app carry the firmware of the day they were built: get the newest one before you leave.

## Guestbook {#guestbook}

The [guestbook](../guestbook/) is where you can leave H. J. Berndt a few kind words about his firmware. **It has nothing to do with money**: no donation, no payment, just a thank-you. He can open the page at any time and read every published message.

You reach it from the **Show some love** button on the "Done!" screen after an install, from the top bar and from the bottom of every page. Write a first name or nickname, optionally your country and your radio, and your message (600 characters at most).

### What gets published {#guestbook-rules}

Every message is **read by a person before it appears**. Before that, the site automatically refuses messages that contain:

- swear words or insults, in English, French or German;
- threats, calls to violence or suicide, hateful slogans;
- links (`http://…`, `www.…`), which are how guestbook spam usually looks.

When a message is refused, the form says why and nothing is stored, so you can rephrase it. A message that passes the checks waits for approval; the moderator may still decline it.

> [!TIP]
> Automatic filters are never perfect. If a perfectly friendly message is refused, rephrase the word that looks rude in another language, or write in English.

### What is stored {#guestbook-data}

- **Only what you type** (name or nickname, country if you chose one, radio, message), the page language and the date and time of sending. Only the day is shown publicly.
- **No account, no e-mail address, no cookie.** Nothing is asked for that could identify you, apart from what you choose to write.
- **Anti-spam without tracking.** The page solves a small calculation in the background ([ALTCHA](https://altcha.org), self-hosted: no third-party service, no cookie). To limit each connection to 3 messages a day, the site keeps a **keyed hash of your IP address for the current day only**, never the address itself; these hashes are deleted after two days at most.
- The moderator's alerts (if turned on) carry the name and the start of a waiting message to the moderator's phone through the ntfy service, or to his mailbox through Brevo.
- A refused message is **deleted**, not archived. To have a published message removed, open an [issue on GitHub](https://github.com/Pierre747/ats-mini-berndt-web-flasher/issues) or ask the moderator.

### Moderation (site owner) {#guestbook-moderation}

Messages are approved on the moderation page, `/guestbook/admin/` (not linked from the site, not indexed). It asks for a secret that only exists in the site's settings on Netlify; until it is set, nothing can be approved and the moderation page says so.

**1. Create a long random secret** (64 characters) on your computer:

::: os
```powershell windows
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })
```
```zsh macos
openssl rand -hex 32
```
```fish linux
openssl rand -hex 32
```
```bash linux
openssl rand -hex 32
```
:::

**2. Add it on Netlify.** Open the site on [app.netlify.com](https://app.netlify.com), then **Site configuration › Environment variables › Add a variable › Add a single variable**:

- Key: `GUESTBOOK_ADMIN_TOKEN`
- Value: the secret from step 1. Tick **Contains secret values** and keep the **Functions** scope.

**3. Redeploy**, so that the functions see the new variable: **Deploys › Trigger deploy › Deploy site**.

**4. Moderate.** Open `/guestbook/admin/`, paste the secret and sign in. The page lists the messages **waiting for review**, with a note when a message mentions a website or is written in capitals. **Publish** shows it to everyone, **Reject** deletes it, **Remove** takes a published message down. The secret is kept in that browser tab only, until you sign out or close it.

> [!WARNING]
> Keep the secret private. Anyone who has it can publish or delete messages. If it leaks, create a new one and replace the variable on Netlify (then redeploy).

### Alerts for the moderator {#guestbook-alerts}

The site can tell you when messages are waiting for review, **at most every 15 minutes** and only when there is something new: a notification on your phone, an e-mail, or both. Each waiting message is announced once. The alert shows the name and the start of each message (not public yet) and opens the moderation page when tapped.

**On your phone (recommended), with [ntfy](https://ntfy.sh)**, a free and open-source notification app with no account:

1. Install **ntfy** ([Android](https://play.google.com/store/apps/details?id=io.heckel.ntfy), [F-Droid](https://f-droid.org/packages/io.heckel.ntfy/) or [iPhone](https://apps.apple.com/app/ntfy/id1625396347)).
2. Create a long random topic name; it acts as a password, since anyone who knows it can read the alerts:

::: os
```powershell windows
$b = New-Object byte[] 12; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); "livre-dor-" + (-join ($b | ForEach-Object { $_.ToString('x2') }))
```
```zsh macos
echo "livre-dor-$(openssl rand -hex 12)"
```
```fish linux
echo "livre-dor-"(openssl rand -hex 12)
```
```bash linux
echo "livre-dor-$(openssl rand -hex 12)"
```
:::

3. In the app, tap **+ (Subscribe to topic)** and paste that name (server: `ntfy.sh`).
4. On Netlify, add the variable `GUESTBOOK_NTFY_TOPIC` with the same name (marked as secret), then redeploy. To use your own ntfy server, also set `GUESTBOOK_NTFY_SERVER` (for example `https://ntfy.example.org`).
5. Test: send a message in the guestbook, then wait up to 15 minutes, or open **Logs & metrics › Functions › guestbook-notify** on Netlify and use **Run now**.

**By e-mail (optional)**, through Brevo (see [the weekly e-mail](#guestbook-digest) for the account and key): set `GUESTBOOK_NOTIFY_TO` to your address, which must be a sender verified in Brevo, plus `BREVO_API_KEY`.

### Weekly e-mail to the author (optional) {#guestbook-digest}

The site can send the author **one e-mail a week** (Sundays, 17:00 UTC) with every message published since the previous e-mail: each one as written, with a German translation when it is in another language, in a warm "postcard" layout. A week without new messages sends nothing, and a message is never sent twice. **This is off** until it is set up, and only with the author's agreement.

It uses [Brevo](https://www.brevo.com)'s transactional e-mail API (free plan: 300 e-mails a day). Set these variables on Netlify like the secret above, then redeploy:

| Variable | Value |
|---|---|
| `GUESTBOOK_DIGEST_ENABLED` | `true` (anything else turns it off) |
| `GUESTBOOK_DIGEST_TO` | the author's address |
| `GUESTBOOK_DIGEST_FROM` | a sender address verified in Brevo (**Senders, domains & dedicated IPs › Senders**); replies go to it |
| `BREVO_API_KEY` | an API key from Brevo (**SMTP & API › API keys**), marked as secret |
| `DEEPL_API_KEY` | optional: a [DeepL API Free](https://www.deepl.com/pro-api) key (500,000 characters a month), marked as secret. Messages not written in German then get a German translation under the original. Without it, or if DeepL fails, only the originals are sent |

The addresses live only in Netlify's settings, never in the repository. To test, open **Logs & metrics › Functions › guestbook-digest** and use **Run now**: the log says how many messages were sent.

## Safe by design {#safe-by-design}

- **Only the right chip.** The flasher reads the chip when you connect and refuses anything that is not an **ESP32-S3** with at least **4 MB** of flash.
- **Only the right file, at the right place.** It installs only a **merged image**, and only at address **0x0** (see [What happens during an install](#what-happens)).
- **Every file checked.** Size and SHA-256 are compared with a reviewed catalogue, and the image structure is inspected (see [File checks explained](#file-checks)). Every write is read back and checked by **MD5**.
- **Nothing without you.** Nothing is written without your explicit confirmation. A full erase only happens if you ask for a [clean install](#standard-vs-clean).
- **Nothing personal leaves your device.** No tracking, no cookies, no third-party scripts (see [Privacy and security](#privacy)).

## Privacy and security {#privacy}

- **Nothing personal is uploaded.** Archives, firmware, backups and logs stay in your browser and on your computer or phone.
- The [Android app](#android-app) has **no internet permission**: Android itself keeps it offline. It has no counter and no tracking.
- The page has **no analytics, no cookies, no third-party scripts and no external fonts**. Your language and theme, and after a verified install the build you installed (for the [new version badge](#notifications)), are stored in your browser only (localStorage, never sent).
- A strict **Content Security Policy** only allows code from the page itself and forbids framing.
::: if hosted
- The firmware is fetched **from this site only** (an unmodified copy of the author's file), and accepted only if its size and SHA-256 match the catalogue. No proxy to any other website is used.
- **Install counter.** After an install has been written **and verified by MD5**, the page sends one anonymous request to this site containing only the **SHA-256 of the firmware image** (a public value, the same for everyone). Nothing about you or your radio is sent: no MAC address, no cookie, no identifier. The site stores a single total (plus one total per variant) and no IP address or date per install. The number shown is indicative: it counts verified installs, not people. When writing starts, the page also asks the counter for its total once (a read that sends nothing), only so that it answers quickly at the end.
::: endif
::: if user-supplied
- The flasher never downloads firmware by itself and does not use any proxy to reach the author's website.
::: endif
- Every write is confirmed by you, written at a fixed address and verified by MD5.
- **Guestbook.** Only what you choose to write is stored, with the date; no account, no e-mail, no cookie, and anti-spam without any third party. Details in [What is stored](#guestbook-data).

## How it works {#how-it-works}

The flasher is a static web page written in TypeScript. It uses [esptool-js](https://github.com/espressif/esptool-js), Espressif's JavaScript port of esptool, to talk to the ESP32-S3 ROM bootloader over Web Serial (on Android: over WebUSB, through a small adapter of our own for the chip's USB serial port; in the [Android app](#android-app): through a small Java bridge to Android's USB host API), and [fflate](https://github.com/101arrowz/fflate) to open ZIP files in the browser.
::: if hosted

The author's archives are not stored in the project's Git repository: the site's build downloads them from his links and deploys them only if their size and SHA-256 match the catalogue. A small server function (a Netlify Function storing one number in Netlify Blobs) keeps the anonymous install counter, and four more run the [guestbook](#guestbook) (messages, moderation, moderator alerts, optional weekly e-mail). These are the only parts that are not static.
::: endif

### Image layout {#image-layout}

Berndt's files are **merged images**: bootloader, partition table and application in one file, meant to be written at **0x0**.

| Address | Content |
|---|---|
| 0x0000 | ESP32-S3 bootloader (DIO, 80 MHz, 4 MB header) |
| 0x8000 | partition table |
| 0x9000 | nvs (20 KiB): settings, **overwritten by the image** |
| 0xE000 | otadata (8 KiB), **overwritten by the image** |
| 0x10000 | app0 (1280 KiB): the application |
| 0x150000 | app1 (1280 KiB) |
| 0x290000 | ffat (1408 KiB): the radio's USB drive |
| 0x3F0000 | coredump (64 KiB) |

The image header says 4 MB. On radios with 8 or 16 MB of flash this is harmless: the bootloader and partitions only use the first 4 MB, and the flasher keeps the header as the author built it.

### Update monitoring {#monitoring}

Every day, a GitHub workflow (`.github/workflows/watch-upstream.yml`) reads the author's page, follows the download link after each anchor (`#download`, `#downloadble`) and downloads the archives **in memory** to compare their SHA-256 with the catalogue. A new archive goes through the same checks as in your browser (ZIP limits, ESP32-S3 merged image, bootloader, partition table, application). If it passes, the workflow adds it to the catalogue as **pending validation** and opens a **pull request**: nothing changes on the site until a maintainer reviews and merges it, ideally after a test from the pull request's preview. When the author replaced a file in place, the old entry is marked as no longer served. Anything unexpected (page layout changed, file missing, checks failed) opens an issue instead. The author's files are never stored in the repository, cached or attached anywhere.

Once merged, a second workflow (`.github/workflows/firmware-releases.yml`) publishes a GitHub Release with the notes, the Atom feed is rebuilt with the site, and returning users see the badge: see [Be told about new versions](#notifications).

The `main` branch is protected: every change goes through a pull request and needs the `test` check (from `.github/workflows/tests.yml`) to pass. A pull request opened by a workflow does not start other workflows, so the watcher starts the tests on its own branch right after opening the pull request. If an older proposal still shows "Expected — Waiting for status to be reported", open **Actions > tests > Run workflow** and pick its `upstream/firmware-…` branch.

## For developers {#developers}

The flasher is a Vite + TypeScript project. You need [Node.js](https://nodejs.org) 22.12 or later and Git. The commands are the same on every system; only the terminal changes.

::: os
```powershell windows
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
npm ci
npm run dev          # http://localhost:5173
npm test             # unit and interface tests
npm run build        # static site in dist/
```
```zsh macos
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
npm ci
npm run dev          # http://localhost:5173
npm test             # unit and interface tests
npm run build        # static site in dist/
```
```fish linux
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
npm ci
npm run dev          # http://localhost:5173
npm test             # unit and interface tests
npm run build        # static site in dist/
```
```bash linux
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
npm ci
npm run dev          # http://localhost:5173
npm test             # unit and interface tests
npm run build        # static site in dist/
```
:::

- `firmware/catalog.json` is the single source of truth for releases and their hashes. The Atom feed (`npm run feed`), the GitHub Releases (`scripts/publish-releases.mjs --dry-run` shows them) and the daily check of the author's page (`npm run watch-upstream`, which edits the catalogue locally) are all generated from it.
- `npm run build` also runs `npm run firmware`, which downloads the author's archives into `public/firmware/` (ignored by Git) and keeps them only if their size and SHA-256 match the catalogue. To skip the download (as in CI), set `FETCH_FIRMWARE=skip`.
- Sources of this documentation: `docs/DOCUMENTATION.md` and `docs/DOCUMENTATION.fr.md`, rendered by `scripts/build-docs.mjs`.
- The README animations are SVG files generated by `scripts/readme-art/gen.py` (see the file for usage).
- `main` is protected by a ruleset: no direct push, no force push, no deletion; changes arrive by pull request once the `test` check is green. The release workflow (releases, offline kit, signed Android app) runs on main after a merge and only creates tags and releases, which this rule does not cover; the Android app's pull-request build (`android.yml`, job `build`) is not a required check because it only runs when the app or the flasher changes.
- `npm run kit` builds the [offline kit](#offline-kit) into `dist-kit/` and `npm run apk` the [Android app](#android-app) into `dist-apk/` (`android/`: a WebView plus a small USB bridge in Java, no dependency besides Android itself).
- See [CONTRIBUTING.md](https://github.com/Pierre747/ats-mini-berndt-web-flasher/blob/main/CONTRIBUTING.md) and [SECURITY.md](https://github.com/Pierre747/ats-mini-berndt-web-flasher/blob/main/SECURITY.md).

### Android app: build it yourself and check it {#apk-build}

The Android app is built **reproducibly**: the same source gives the same app, byte for byte. So you do not have to trust the published file: rebuild it and compare. You need [Node.js](https://nodejs.org) 22.12 or later, Git, **JDK 17** and the **Android SDK** (`ANDROID_HOME` set, for example by Android Studio). The build downloads a fixed Gradle version and checks its SHA-256. It also downloads the author's two firmware files and checks them against the catalogue, exactly as the official build does.

::: os
```powershell windows
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
git checkout <commit>     # "Built from commit" in ats-mini-berndt-flasher.apk.txt
npm ci
npm run kit
npm run apk                              # dist-apk\ats-mini-berndt-flasher.apk (unsigned)
npm run apk:compare -- $HOME\Downloads\ats-mini-berndt-flasher.apk dist-apk\ats-mini-berndt-flasher.apk
```
```zsh macos
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
git checkout <commit>     # "Built from commit" in ats-mini-berndt-flasher.apk.txt
npm ci
npm run kit
npm run apk                              # dist-apk/ats-mini-berndt-flasher.apk (unsigned)
npm run apk:compare -- ~/Downloads/ats-mini-berndt-flasher.apk dist-apk/ats-mini-berndt-flasher.apk
```
```fish linux
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
git checkout <commit>     # "Built from commit" in ats-mini-berndt-flasher.apk.txt
npm ci
npm run kit
npm run apk                              # dist-apk/ats-mini-berndt-flasher.apk (unsigned)
npm run apk:compare -- ~/Downloads/ats-mini-berndt-flasher.apk dist-apk/ats-mini-berndt-flasher.apk
```
```bash linux
git clone https://github.com/Pierre747/ats-mini-berndt-web-flasher.git
cd ats-mini-berndt-web-flasher
git checkout <commit>     # "Built from commit" in ats-mini-berndt-flasher.apk.txt
npm ci
npm run kit
npm run apk                              # dist-apk/ats-mini-berndt-flasher.apk (unsigned)
npm run apk:compare -- ~/Downloads/ats-mini-berndt-flasher.apk dist-apk/ats-mini-berndt-flasher.apk
```
:::

The comparison opens both apps and compares every file inside. It ignores only the signature, which you cannot reproduce without the project's private key. **Identical content** means the published app was built from this source and nothing else. Every pull request also builds the app twice in CI and checks that both builds are identical.

### Signing key of the Android app (maintainer) {#apk-signing}

The app is signed with a key that only the maintainer holds. It never appears in the repository or in any log: GitHub keeps it as encrypted secrets and gives it only to the release workflow on `main`. As long as the secrets are missing, no app is published. To create it, once, with **keytool** (part of the JDK):

::: os
```powershell windows
keytool -genkeypair -v -keystore ats-flasher-release.jks -storetype PKCS12 -alias ats-flasher -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=ATS Mini Berndt Web Flasher"
keytool -list -v -keystore ats-flasher-release.jks -alias ats-flasher    # note the SHA256 line
[Convert]::ToBase64String([IO.File]::ReadAllBytes("ats-flasher-release.jks")) | Set-Clipboard
```
```zsh macos
keytool -genkeypair -v -keystore ats-flasher-release.jks -storetype PKCS12 -alias ats-flasher -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=ATS Mini Berndt Web Flasher"
keytool -list -v -keystore ats-flasher-release.jks -alias ats-flasher    # note the SHA256 line
base64 -i ats-flasher-release.jks | pbcopy
```
```fish linux
keytool -genkeypair -v -keystore ats-flasher-release.jks -storetype PKCS12 -alias ats-flasher -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=ATS Mini Berndt Web Flasher"
keytool -list -v -keystore ats-flasher-release.jks -alias ats-flasher    # note the SHA256 line
base64 -w0 ats-flasher-release.jks | wl-copy     # or: | xclip -selection clipboard
```
```bash linux
keytool -genkeypair -v -keystore ats-flasher-release.jks -storetype PKCS12 -alias ats-flasher -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=ATS Mini Berndt Web Flasher"
keytool -list -v -keystore ats-flasher-release.jks -alias ats-flasher    # note the SHA256 line
base64 -w0 ats-flasher-release.jks | wl-copy     # or: | xclip -selection clipboard
```
:::

Then, on GitHub: **Settings**, **Secrets and variables**, **Actions**, **New repository secret**, four times:

| Name | Value |
| --- | --- |
| `ATS_KEYSTORE_BASE64` | the text copied by the last command |
| `ATS_KEYSTORE_PASSWORD` | the password chosen in `keytool` |
| `ATS_KEY_ALIAS` | `ats-flasher` |
| `ATS_KEY_PASSWORD` | the same password (a PKCS12 key has only one) |

> [!WARNING]
> Keep `ats-flasher-release.jks` and its password in two safe places (a password manager and an offline copy). If the key is lost, installed apps can no longer be updated: everybody would have to uninstall and reinstall. Never commit it, never send it to anybody. The SHA-256 of the certificate is public: it is written in `ats-mini-berndt-flasher.apk.txt` in each release so that users can check it.

## FAQ {#faq}

**Is this the official flasher?**
No. It is an independent tool. Questions about the firmware itself go to the author; questions about the flasher go to [the project's GitHub](https://github.com/Pierre747/ats-mini-berndt-web-flasher).

::: if hosted
**Where does the firmware come from?**
From the author's own builds, copied **unmodified** with his permission. The flasher accepts the file only if its size and SHA-256 match the catalogue, which lists the same values as the author's original download. You can always choose **Use my own file instead** and drop a ZIP from the author's page.

**What is the number on the success screen?**
The number of installs made with this flasher that were written **and verified**. It is anonymous (see [Privacy](#privacy)) and only appears after a successful install.
::: endif
::: if user-supplied
**Why do I have to download the firmware myself?**
The author has not given permission to redistribute his files, so this project does not host them. The Download button links to the author's own file, and you drop it into the flasher. If the author agrees one day, the flasher is ready to fetch a verified copy by itself.
::: endif

**Can I go back to the stock firmware?**
Yes, with your [backup](#restore). Without a backup, you need the stock firmware file from its maker.

**Will I lose my station lists?**
Settings and memories in NVS are reset by every install. Files on the radio's USB drive are normally kept by a standard install. [Export your memories](#export-memories) to be safe, then [put them back](#import-memories) after the install.

**Does the Bluetooth build have the audio spectrum, SSTV or WeFAX?**
No. It has no I2S, so none of them, even with the microphone mod. Choose the build without Bluetooth if you need them. See [Variants](#variants).

**Can I use the Bluetooth build on my V4?**
Yes. A first test on the maintainer's V4 works (Bluetooth on), but it is not validated yet. [Read this first](#ble-on-v4).

**Do I have to create `ble` and `noserial` myself for the Bluetooth build?**
No: the flasher adds them to the radio's USB drive right after the install and says so on the success screen. Only if it could not (for example after a clean install) does it ask you to [create them by hand](#ble-files).

**Why does the flasher not ask which radio I have?**
On the author's advice: his firmware runs on all these devices and needs no flash-size distinction, while many people do not know which version they bought. The flasher checks the chip and the flash itself when you connect. See [Do I need to know my radio model?](#identify-your-radio).

**Does it work on a phone?**
Yes on Android, in Chrome, with a USB-C OTG adapter: see [Flash from an Android phone](#android). It also works [without internet](#offline), there is an [Android app](#android-app) with the firmware inside and no internet permission, and the author's [two-app method](#android-apps) is another option. An iPhone cannot flash the radio.

## Further reading {#further-reading}

This page covers installing the firmware. To **use** it (menus, knob, scans, decoders, files, serial commands, TinySA link):

- [H. J. Berndt's development log](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html): the author's own page, the reference (in German).
- [Wellenplan: ATS Mini with H. J. Berndt firmware](https://valentinvieriu.github.io/wellenplan/receivers/ats-mini-berndt/): a detailed community guide in English, built from the author's log, with a [list of checks to run on your own radio](https://valentinvieriu.github.io/wellenplan/receivers/ats-mini-berndt/check-on-your-radio). Several parts of this page come from it: the export conditions, the import files, the build check, the V4 revisions and the 1 kHz test, the drive repair messages.
- [1c3d: in-depth guide to the Berndt firmware on the ATS Mini V4](https://1c3d.com/howtos/hjberndt-firmware-ats-mini-v4-indepth-guide).
- Peter Neufeld: [WeFax and SSTV for the MiniRadio V1 to V4b](https://peterneufeld.wordpress.com/2026/06/08/wefax-sstv-for-ats-miniradio-v1-to-v4b/) and [the I2S microphone mod on a V4](https://peterneufeld.wordpress.com/2026/07/15/miniradio-v4-i2s-mic-mod/).

These sites are independent from this flasher and from each other.

## Credits and licences {#credits}

- **Firmware**: H. J. Berndt, all rights reserved. Served unmodified by this site with his permission (December 2026, until revoked); never stored in the project's GitHub repository. [Original page](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html).
- **Flasher**: Sam & Pierrot, MIT licence. The MIT licence does not apply to the firmware.
- **Libraries**: [esptool-js](https://github.com/espressif/esptool-js) (Apache-2.0), [fflate](https://github.com/101arrowz/fflate) (MIT), [Lucide](https://lucide.dev) icons (ISC), [SparkMD5](https://github.com/satazor/js-spark-md5) (WTFPL or MIT), [pako](https://github.com/nodeca/pako) (MIT and Zlib), [markdown-it](https://github.com/markdown-it/markdown-it) for this page (MIT), [@netlify/blobs](https://github.com/netlify/primitives) for the install counter and the guestbook (MIT), [altcha-lib](https://github.com/altcha-org/altcha-lib) for the guestbook's anti-spam check (MIT), [obscenity](https://github.com/jo3-l/obscenity) (MIT) and the [List of Dirty, Naughty, Obscene, and Otherwise Bad Words](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) (CC BY 4.0, French and German lists, a few everyday words removed) for its automatic moderation.
- **Thanks**: to the community authors whose work helped complete this documentation: [Wellenplan](https://valentinvieriu.github.io/wellenplan/receivers/ats-mini-berndt/) by Valentin Vieriu, the [1c3d guide](https://1c3d.com/howtos/hjberndt-firmware-ats-mini-v4-indepth-guide) and [Peter Neufeld](https://peterneufeld.wordpress.com/) (V4 revisions, I2S microphone). See [Further reading](#further-reading).
- **Illustrations**: original drawings made for this project. They are stylised and not affiliated with any manufacturer.
- Not affiliated with H. J. Berndt, AMNVOLT, Espressif or Skyworks.

## Glossary {#glossary}

| Term | Meaning |
|---|---|
| ESP32-S3 | The Espressif microcontroller inside the ATS Mini. |
| SI4732 / SI4735 | The Skyworks radio receiver chip. |
| Flash | The memory that holds the firmware, settings and files. |
| Merged image | One file containing bootloader, partition table and application, written at 0x0. |
| NVS | Non-volatile storage: where settings and memories live. |
| FAT / FFat | The partition the radio shows as a USB drive. |
| Drive mode | Starting the radio with the knob held down: it then shows its files to the computer as a USB drive ([how](#usb-drive)). |
| Backlight, SoftMute, Freeze | Two menu numbers that also choose a function, and the long press (about 3.5 s) that runs it, for example an [export](#export-memories). |
| Web Serial | The browser feature that lets a page talk to a serial device after you allow it. |
| WebUSB | The browser feature that lets a page talk to a USB device after you allow it; used by the flasher on Android. |
| MD5 / SHA-256 | Fingerprints of a file, used to check that nothing changed. |
| esptool | Espressif's official command-line flashing tool. |
| BLE | Bluetooth Low Energy. |
