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

## 2026-12-14/15 — Android phones (WebUSB), test address `?android`

| Item | Maintainer (2026-12-14) | Firmware author (2026-12-15) |
|---|---|---|
| Radio | ATS Mini V4 | ATS Mini V3S |
| Phone / system | Android phone, Chrome | Redmi Note 13, Android 14, Chrome |
| Link | WebUSB, the flasher's own CDC adapter (`303a:1001`) | same |
| Firmware | Without Bluetooth | Bluetooth build |
| Result | Reported "works perfectly" | Reported working (install counter showed no. 9) |

Phone model, Android version and timings of the maintainer's test, and the backup duration on a phone, were not recorded. Other Android browsers are not tested. After these two reports, Android was opened to everyone (no `?android` needed).

## 2026-12-15 — `ble` and `noserial` created by the flasher, ATS Mini V4 (maintainer's unit)

- Test address `?ble-files` (deploy of PR #8), Bluetooth build, option ticked.
- Result reported by the maintainer: Bluetooth works on the V4 afterwards.
- Not recorded individually: the listing of the drive after the test, whether the flasher reconnected without the BOOT button with `noserial` present, and whether a second run changed nothing (covered by unit tests only).
- After this report the creation became automatic for every install of the Bluetooth build (no option, mentioned in the confirmation dialog).

## 2026-12-15 — restore from the browser (test address `?restore`, now open to all)

Built 2026-12-15 and tested the same day on the maintainer's ATS Mini V4 (16 MB flash), with Chrome on Linux, through the test address `?restore`.

| Item | Result |
|---|---|
| Backup | Web backup of the radio, then a different build installed |
| Restore | Whole 16 MB backup written at 0x0; success screen with the MD5 checked over the whole flash |
| After power cycle | Maintainer's report: "the restore worked, my radio works, everything is fine" |
| Duration | Not recorded |

Seen during the test: the progress bar stayed at 100 % while the chip checked the whole flash, with no visible message; fixed the same day (a "Checking the whole flash" message, then a clear success screen). Settings and USB-drive files were not checked one by one in the report.

After this test the restore was opened to everyone (`RESTORE_PUBLIC = true` in `src/flasher/support.ts`).

What the flasher does: checks that the file is exactly the size of the detected flash, starts with a valid ESP32-S3 bootloader and partition table, and matches its `.sha256` file when one is picked with it; warns (tick box) when the MAC in the file name is another radio's; asks for an explicit "everything is replaced" confirmation; writes the whole file at 0x0 with flash mode, frequency and size kept; compares the MD5 computed by the chip over the whole flash with the file's; resets the radio.

Protocol (maintainer's V4):

1. Open the flasher with `?restore`, connect, make a web backup (`.bin` + `.sha256`). Note one or two settings on the radio (volume, band) and the files on its USB drive.
2. Install the other build (for example the Bluetooth one), check that the radio starts with it.
3. Back to the first screen, click **Restore a backup** under the firmware cards (or Advanced → **Restore a backup** at the install step), connect, then pick the `.bin` and its `.sha256` together. Check the dialog (file, SHA-256 matches, same radio), confirm.
4. Note the duration. The success message must show the MD5. Switch the radio off and on.
5. Check: the original build runs again, the noted settings are back, the USB drive shows the same files.
