# Hardware test log

Real results only. Each entry says what was done, on which unit, and what was **not** tested.

## 2026-12-13 — ATS Mini V4 (maintainer's unit), web flasher test deployment

| Item | Result |
|---|---|
| Browser connection (Web Serial, esptool-js 0.7.1) | OK |
| Chip | ESP32-S3 (QFN56), revision v0.2 |
| Features reported | Wi-Fi, BLE, Embedded PSRAM 8MB (AP_3v3) |
| Flash ID / detected size | 0x184046 / **16 MB** |
| Firmware already installed | Berndt "nov 26 TinySA support", no BLE (installed manually before this project) |
| Web backup | 16,777,216 bytes, completed |
| Install | **Not run** (cancelled at the confirmation dialog on purpose) |

### Offline analysis of the web backup

- Size equals the detected flash size (16 MB).
- 0x0000–0x8FFF (bootloader + partition table) and 0x10000–0xCBB2F (application) are **byte-identical** to `targetRemoteNoBLE.bin` (SHA-256 `7c030d59…c5c8d18906`). The read path of the web backup is therefore exact on the 0.83 MB of known content.
- NVS (0x9000–0xDFFF) contains 3,326 non-erased bytes: the radio's own settings, as expected.
- otadata holds one valid entry (sequence 1) → the radio boots app0.
- The FAT drive (0x290000) contains data; coredump is empty.
- Leftover data from earlier firmware remains outside the current layout (end of app0, app1, and 0x610000–0x7EFFFF, e.g. old station-list text). It is ignored by the current firmware and is not a bootable copy of the factory firmware.

### 16 MB flash vs 4 MB image header

Berndt's image declares 4 MB in its bootloader header and its partitions end at 0x400000. On a 16 MB chip the bootloader simply uses the first 4 MB; the remaining 12 MB are unused. The flasher writes with `flashSize: "keep"`, so the header is never changed, and it only requires the detected flash to be **at least** 4 MB. This unit already runs this exact image, so the combination works in practice.

### Install with the web flasher (same unit, same evening)

| Item | Result |
|---|---|
| Variant / file | Without Bluetooth, `targetRemoteNoBLE.bin` (SHA-256 `7c030d59…c5c8d18906`) |
| Options | Standard install (no full erase) |
| Write | at 0x0, completed |
| Verification | MD5 read back from the chip `5f9f07ce191a7188d5f29332d4d95fbc` = MD5 of the file |
| After power cycle | Maintainer's report: "everything works perfectly", no problem |

Not individually confirmed in that report: settings reset as expected, USB-drive files kept, CW/RTTY decoding, USB serial control, BLE (not applicable: the BLE build is not offered for V4).

### Release status

On 2026-12-13 the maintainer marked the November 2026 release without Bluetooth as **Validated** on the basis of this install and his overall report. The individual checks listed above remain recommended for later releases.

### Still to do

- Compare the web backup with a command-line backup (`esptool read-flash 0 ALL`) of the same unit.
- Confirm individually the remaining checks of the validation protocol (settings reset, drive files kept, CW/RTTY, USB serial).
- Test the Bluetooth build on a V4 (now offered to every radio, on the author's advice; marked "Not tested" until then).
- Test the "create `ble` and `noserial`" option (`?ble-files`, Bluetooth build only) on a V4, after a full command-line backup:
  1. Install the Bluetooth build with the option ticked; the success screen must say the files were created.
  2. Power-cycle; on the computer the radio's drive must list `ble` and `noserial` (0 bytes) next to the files that were there before.
  3. Bluetooth must switch on by itself 30 s after power-on (grey then blue BLE symbol).
  4. Reconnect the flasher: check that it still connects with `noserial` present (auto-reset, no BOOT button), and that running the option again changes nothing.
  5. Only then set `BLE_FILES_PUBLIC = true` in `src/flasher/support.ts`.

## 2026-12-14/15 — Android phones (WebUSB), test address `?android`

| Item | Maintainer (2026-12-14) | Firmware author (2026-12-15) |
|---|---|---|
| Radio | ATS Mini V4 | ATS Mini V3S |
| Phone / system | Android phone, Chrome | Redmi Note 13, Android 14, Chrome |
| Link | WebUSB, the flasher's own CDC adapter (`303a:1001`) | same |
| Firmware | Without Bluetooth | Bluetooth build |
| Result | Reported "works perfectly" | Reported working (install counter showed no. 9) |

Phone model, Android version and timings of the maintainer's test, and the backup duration on a phone, were not recorded. Other Android browsers are not tested. After these two reports, Android was opened to everyone (no `?android` needed).
