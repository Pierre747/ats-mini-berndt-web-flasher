# Technical documentation — ATS Mini Berndt Web Flasher

> US English version. [Version française](DOCUMENTATION.fr.md).
> This flasher is an **unofficial** tool. The firmware is the work of H. J. Berndt; this project does not distribute it.

## I want to…

- [Install the firmware with the web flasher](#install-with-the-web-flasher)
- [Back up my radio's whole flash before starting](#backup-and-restore-cachyos--arch-linux-fish)
- [Restore my backup](#restore-the-backup)
- [Set up serial port permissions on Linux](#serial-port-permissions-on-linux)
- [Know which variant fits my radio](#variants-and-hardware-compatibility)
- [Recover a radio that no longer starts](#recovery)

---

## Install with the web flasher

1. Open the flasher in desktop **Chrome, Chromium, Edge or Opera** (Web Serial is required).
2. **Step 1**: choose your radio (V1, V3, V4 or other). USB cannot detect the revision.
3. **Step 2**: choose the variant. On an **ATS Mini V4, only the build without Bluetooth is offered**.
4. **Step 3**: download the archive from [Berndt's website](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html#download) and drop it into the flasher. It is opened locally; nothing is uploaded.
5. The flasher checks the archive (paths, sizes), the binary (bootloader, partition table, application, checksums, SHA-256) and compares its SHA-256 with the catalogue.
6. **Step 4**: plug in the radio, then **switch it ON** (a radio that is off is not detected), click **Connect** and pick its port. The flasher checks that it is an **ESP32-S3** with at least **4 MB** of flash.
7. Click **Install firmware**, tick the confirmation, then **Install now**.
8. The image is written **only at 0x0**, then the written range is **verified with MD5**.
9. Switch the radio off and on again.

> [!WARNING]
> Berndt's image fills the **NVS** area (0x9000–0xDFFF) with 0xFF. Every install, even without erasing, **resets settings and memories**. Files on the radio's USB drive (FAT partition at 0x290000) are outside the image and are normally kept. Export your memories first: send `4` over serial, or Backlight 51 + long press "Freeze" (`memo.txt`); settings with Backlight 54 (`settings.txt`).

### Standard install or clean install

| | Standard (default) | Clean install (advanced option) |
|---|---|---|
| Erase first | no | **whole flash** |
| Settings (NVS) | reset (covered by the image) | reset |
| Files on the USB drive | normally kept | **deleted** |
| When to use | always first | only if the firmware misbehaves afterwards |

A clean install requires a second, explicit confirmation.

---

## Backup and restore (CachyOS / Arch Linux, fish)

> [!IMPORTANT]
> Make this backup **before the first test**. It holds your current firmware, settings and files. Keep it on your computer: **never upload it to GitHub or any server**.

These commands only **read** the flash, except in "Restore". They are written for the **fish** shell.

### 1. Install esptool (pinned, isolated)

```fish
sudo pacman -S --needed python-pipx
pipx install esptool==5.7.0
pipx ensurepath   # open a new terminal if esptool is not found
esptool version   # must print 5.7.0
```

### 2. Serial port permissions

```fish
ls -l /dev/ttyACM*            # group must be "uucp"
groups | string match -q -r '\buucp\b'; or sudo usermod -aG uucp $USER
# if usermod ran: log out and back in
```

### 3. Identify the port

Connect the radio with a **data** cable, switch it on, then:

```fish
ls -l /dev/serial/by-id/      # look for "Espressif" / "USB_JTAG_serial_debug_unit"
set -gx ATS_PORT /dev/ttyACM0 # adjust if needed
```

### 4. Identify the chip and the real flash size

```fish
esptool --chip esp32s3 --port $ATS_PORT flash-id
```

Note `Chip type: ESP32-S3`, the `Features`, the `MAC` and above all **`Detected flash size`** (for example 4MB, 8MB or 16MB). Do not assume every unit has the same size.

### 5. Back up the whole flash

```fish
set -gx ATS_BACKUP_DIR ~/Downloads/ats-mini-backups   # ~/Téléchargements on a French desktop
mkdir -p $ATS_BACKUP_DIR
set -gx ATS_BACKUP $ATS_BACKUP_DIR/ats-mini-full-(date +%Y%m%d-%H%M%S).bin
esptool --chip esp32s3 --port $ATS_PORT read-flash 0 ALL $ATS_BACKUP
```

`ALL` reads the whole detected size. This takes several minutes.

### 6. Check the backup

```fish
stat -c %s $ATS_BACKUP                       # 4MB = 4194304, 8MB = 8388608, 16MB = 16777216
sha256sum $ATS_BACKUP | tee $ATS_BACKUP.sha256
esptool --chip esp32s3 --port $ATS_PORT verify-flash 0 $ATS_BACKUP   # read-only, MD5 computed on the chip
esptool --chip esp32s3 image-info $ATS_BACKUP                        # start must be a valid ESP32-S3 bootloader
```

`verify-flash` must end with `Verification successful`. Then copy the `.bin` and `.sha256` to a second drive.

### Restore the backup

> [!CAUTION]
> This **rewrites the whole flash**. Only use **your own** backup, taken from **this** radio.

```fish
sha256sum -c $ATS_BACKUP.sha256          # must print "OK"
esptool --chip esp32s3 --port $ATS_PORT write-flash --flash-size keep 0 $ATS_BACKUP
```

`write-flash` verifies the write automatically ("Hash of data verified"). Power-cycle the radio. Restoring also brings back settings and files as they were at backup time.

### Backup from the browser

The flasher has an **experimental** web backup (Advanced options). It has **not been validated on hardware yet**; use the procedure above for now.

---

## Serial port permissions on Linux

- The radio shows up as `/dev/ttyACM0` (ESP32-S3 native USB, ID `303a:1001`).
- On Arch Linux and CachyOS this device belongs to the **`uucp`** group. Add your user to it, then log in again.
- **Do not** use `chmod 666` or a `MODE="0666"` udev rule: that would give every user and service access to the port.
- Close any serial terminal (CoolTerm, Arduino IDE, `screen`) before connecting the flasher.
- Opening the port with DTR/RTS asserted may reset the radio; this is expected while flashing.

## Browsers

| Browser | Web Serial |
|---|---|
| Chrome, Chromium, Edge, Opera (desktop, version 89+) | yes |
| Firefox, Safari, iOS browsers | no |

The page must be served over HTTPS (or `localhost`).

---

## Variants and hardware compatibility

| | Without Bluetooth (recommended) | With Bluetooth (experimental) |
|---|---|---|
| Archive / binary | `targetTinySA.zip` / `targetRemoteNoBLE.bin` | `targetBLEtest.zip` / `targetBLEtest.bin` |
| CW, RTTY, audio spectrum, USB serial, TinySA | yes | yes |
| SSTV, WeFAX | yes, **with the I2S microphone mod** | no |
| Bluetooth LE control | no | yes |
| Free RAM | normal | very low, may be unstable |

| Hardware | Without Bluetooth | With Bluetooth |
|---|---|---|
| ATS Mini V1 | tested by the author | tested by the author |
| ATS Mini V3 (incl. AMNVOLT V3) | tested by the author | tested by the author |
| ATS Mini V4 | reported working by a user, not yet validated | **not offered** |
| Other / unknown | not tested | not offered |

Berndt states he never had a V4 and cannot say anything about it. Detecting an ESP32-S3 does not guarantee compatibility with every hardware revision.

See the [hardware test log](hardware-tests.md) for real results (first entry: ATS Mini V4, ESP32-S3 rev v0.2, 16 MB flash, 8 MB PSRAM).

**I2S mod** (SSTV/WeFAX): INMP441 microphone on GPIO 12/13/14, 3.3 V and GND, described by the author on V1. Unshielded lines can disturb reception while an I2S decoder is active.

### Image layout (verified)

| Range | Content |
|---|---|
| 0x0000 | ESP32-S3 bootloader (DIO, 80 MHz, 4 MB header) |
| 0x8000 | partition table |
| 0x9000 | nvs (20 KiB) — **overwritten by the image** |
| 0xE000 | otadata (8 KiB) — **overwritten by the image** |
| 0x10000 | app0 (1280 KiB) — application |
| 0x150000 | app1 (1280 KiB) |
| 0x290000 | ffat (1408 KiB) — the radio's USB drive |
| 0x3F0000 | coredump (64 KiB) |

These files are **merged images** installed at **0x0**. Writing them at 0x10000 would leave the radio unbootable; the flasher refuses any other address and refuses application-only images.

---

## Recovery

The ESP32-S3 boot ROM cannot be overwritten: a radio that no longer starts after an interrupted install can normally be reflashed.

1. Unplug and replug the radio, switch it on and install again.
2. If it is not detected and your board has **BOOT** and **RESET** buttons (case must be opened), hold BOOT and press RESET (or plug in USB) to force download mode.
3. Restore your backup ([see above](#restore-the-backup)).
4. If the radio's USB drive misbehaves, Berndt recommends formatting it from the PC (files are lost, firmware stays).

---

## Update monitoring and validation policy

An automated job checks Berndt's page daily. Every release goes through three states:

1. **Detected**: a new link or hash was found.
2. **Pending validation**: the archive passed automatic checks and waits for a hardware test.
3. **Validated**: tested manually on real hardware.

Only **Validated** releases can become the recommended release. Both variants are tracked independently. If the page becomes unreachable, previously validated data is never removed.

## Credits and licence

- Firmware: **H. J. Berndt**, all rights reserved. [Original page](http://www.hjberndt.de/dvb/pocketSI4735DualCoreDecoder.html).
- Flasher code: MIT licence, which does not apply to the firmware.
- Libraries: [esptool-js](https://github.com/espressif/esptool-js) (Apache-2.0), [fflate](https://github.com/101arrowz/fflate) (MIT), [Lucide](https://lucide.dev) (ISC), [SparkMD5](https://github.com/satazor/js-spark-md5) (WTFPL or MIT), [pako](https://github.com/nodeca/pako) (MIT and Zlib).

Made with passion by Sam & Pierrot.
