/**
 * Thin, safety-first wrapper around esptool-js.
 *
 * Every write goes through `install()`, which:
 *  - refuses anything but an analysed merged image at 0x0,
 *  - refuses non ESP32-S3 chips and flash smaller than the image requires,
 *  - writes with flash mode/frequency/size set to "keep" (the binary is never patched),
 *  - verifies the written range with the ROM/stub MD5 command.
 * The only other write is `prepareBleFiles()` (Bluetooth build only): one root-directory sector of the
 * radio's USB drive, read first, verified after, restored if the check fails.
 */
import { ESPLoader, Transport, type IEspLoaderTerminal } from "esptool-js";
import type { MergedImageReport } from "../firmware/image";
import { md5Hex, parsePartitionTable, PARTITION_TABLE_OFFSET } from "../firmware/image";
import { BleFilesError, findFatPartition, parseBootSector, planBleFiles, type BleFilesPlan } from "./ble-files";
import { UsbCdcSerialPort } from "./webusb-cdc";
import { NativeUsbSerialPort } from "./native-usb";

/** A Web Serial port, the radio's USB port driven over WebUSB (Android Chrome), or by the Android app. */
export type RadioPort = SerialPort | UsbCdcSerialPort | NativeUsbSerialPort;

export const FLASH_BAUDRATE = 921600;
export const ROM_BAUDRATE = 115200;
/**
 * Upper bound for "open the port, sync with the ROM bootloader, load the stub, identify the chip".
 * A real ESP32-S3 answers in a few seconds; a port with no radio behind it (or another device) would
 * otherwise keep esptool-js retrying and leave the page busy.
 */
export const CONNECT_TIMEOUT_MS = 25_000;

export type FlashErrorCode =
  | "port_open_failed"
  | "no_sync"
  | "timeout"
  | "not_esp32s3"
  | "flash_size_unknown"
  | "flash_too_small"
  | "image_not_checked"
  | "wrong_address"
  | "verify_failed"
  | "disconnected"
  | "aborted"
  | "unknown";

export class FlashError extends Error {
  constructor(
    public readonly code: FlashErrorCode,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "FlashError";
  }
}

export interface DeviceInfo {
  chipName: string;
  description: string;
  features: string[];
  mac: string;
  flashSize: string | undefined;
  flashSizeBytes: number | undefined;
}

export interface ProgressEvent {
  phase: "erasing" | "writing" | "verifying" | "reading";
  done: number;
  total: number;
}

/** The subset of ESPLoader this module relies on (lets tests use a fake). */
export interface LoaderLike {
  chip: { CHIP_NAME: string; getChipDescription(l: never): Promise<string>; getChipFeatures(l: never): Promise<string[]>; readMac(l: never): Promise<string> };
  main(mode?: string): Promise<string>;
  detectFlashSize(): Promise<string | undefined>;
  eraseFlash(): Promise<unknown>;
  writeFlash(options: {
    fileArray: { data: Uint8Array; address: number }[];
    flashMode: "keep";
    flashFreq: "keep";
    flashSize: "keep";
    eraseAll: boolean;
    compress: boolean;
    reportProgress?: (fileIndex: number, written: number, total: number) => void;
    calculateMD5Hash?: (image: Uint8Array) => string;
  }): Promise<void>;
  flashMd5sum(addr: number, size: number): Promise<string>;
  readFlash(addr: number, size: number, onPacketReceived?: (packet: Uint8Array, progress: number, totalSize: number) => void): Promise<Uint8Array>;
  after(mode?: string, usingUsbOtg?: boolean): Promise<void>;
}

export interface TransportLike {
  disconnect(): Promise<void>;
}

const SIZE_RE = /^(\d+)(KB|MB)$/;
export function flashSizeToBytes(size: string | undefined): number | undefined {
  const m = size ? SIZE_RE.exec(size) : null;
  if (!m) return undefined;
  return Number(m[1]) * (m[2] === "MB" ? 1024 * 1024 : 1024);
}

function classify(e: unknown): FlashError {
  if (e instanceof FlashError) return e;
  const msg = e instanceof Error ? e.message : String(e);
  if (/Failed to open|already open|NetworkError|InvalidStateError/i.test(msg)) return new FlashError("port_open_failed", msg, e);
  if (/Failed to connect|Wrong boot mode|sync/i.test(msg)) return new FlashError("no_sync", msg, e);
  if (/device has been lost|disconnected|The device has been lost|NotFoundError|BreakError/i.test(msg)) return new FlashError("disconnected", msg, e);
  if (/MD5 of file does not match/i.test(msg)) return new FlashError("verify_failed", msg, e);
  return new FlashError("unknown", msg, e);
}

/** Close the port, but never wait more than a few seconds for it. */
async function releaseTransport(transport: TransportLike, limitMs = 3000): Promise<void> {
  await Promise.race([transport.disconnect().catch(() => undefined), new Promise((r) => setTimeout(r, limitMs))]);
}

export class FlasherSession {
  private lostFlag = false;
  private get lost(): boolean {
    return this.lostFlag || (this.port instanceof NativeUsbSerialPort && this.port.lost);
  }
  private set lost(v: boolean) {
    this.lostFlag = v;
  }
  private onSerialDisconnect = (ev: Event) => {
    if ((ev.target as SerialPort | null) === this.port) this.lost = true;
  };
  private onUsbDisconnect = (ev: Event) => {
    if (this.port instanceof UsbCdcSerialPort && (ev as USBConnectionEvent).device === this.port.device) this.lost = true;
  };

  private constructor(
    private readonly loader: LoaderLike,
    private readonly transport: TransportLike,
    private readonly port: RadioPort | null,
    public readonly device: DeviceInfo,
  ) {
    if (typeof navigator !== "undefined" && navigator.serial) {
      navigator.serial.addEventListener("disconnect", this.onSerialDisconnect);
    }
    if (typeof navigator !== "undefined" && navigator.usb) {
      navigator.usb.addEventListener("disconnect", this.onUsbDisconnect);
    }
  }

  /** Open the port chosen by the user, sync with the ROM bootloader, load the stub and identify the chip. */
  static async connect(port: RadioPort, terminal?: IEspLoaderTerminal, timeoutMs = CONNECT_TIMEOUT_MS): Promise<FlasherSession> {
    // Transport is typed against Web Serial; the WebUSB adapter implements the same subset (open, close,
    // readable, writable, setSignals, getInfo) plus an in-place setBaudRate.
    const transport = new Transport(port as SerialPort, false);
    const loader = new ESPLoader({ transport, baudrate: FLASH_BAUDRATE, romBaudrate: ROM_BAUDRATE, terminal });
    return FlasherSession.connectWithTimeout(loader as unknown as LoaderLike, transport, port, timeoutMs);
  }

  /**
   * Identification with a hard time limit. On timeout or error the port is released (with its own short
   * limit, so a stuck port can never freeze the page) and a FlashError is thrown.
   */
  static async connectWithTimeout(loader: LoaderLike, transport: TransportLike, port: RadioPort | null, timeoutMs: number): Promise<FlasherSession> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = FlasherSession.fromLoader(loader, transport, port);
    attempt.catch(() => undefined); // may settle after the timeout; never leave it unhandled
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new FlashError("timeout", `No answer from the device within ${Math.round(timeoutMs / 1000)} s`)), timeoutMs);
    });
    try {
      return await Promise.race([attempt, timeout]);
    } catch (e) {
      await releaseTransport(transport);
      throw classify(e);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Exposed for tests: build a session from an already constructed loader. */
  static async fromLoader(loader: LoaderLike, transport: TransportLike, port: RadioPort | null): Promise<FlasherSession> {
    await loader.main("default_reset");
    const chip = loader.chip;
    const l = loader as never;
    const flashSize = await loader.detectFlashSize();
    const device: DeviceInfo = {
      chipName: chip.CHIP_NAME,
      description: await chip.getChipDescription(l),
      features: await chip.getChipFeatures(l),
      mac: await chip.readMac(l),
      flashSize,
      flashSizeBytes: flashSizeToBytes(flashSize),
    };
    return new FlasherSession(loader, transport, port, device);
  }

  /** Throws when the connected device cannot receive this image. */
  assertCompatible(report: MergedImageReport): void {
    if (this.device.chipName !== "ESP32-S3") {
      throw new FlashError("not_esp32s3", `Connected chip is ${this.device.chipName}, not ESP32-S3`);
    }
    if (this.device.flashSizeBytes === undefined) {
      throw new FlashError("flash_size_unknown", "The flash size could not be detected");
    }
    const needed = Math.max(report.bootloader.flashSizeBytes, ...report.partitionTable.entries.map((p) => p.offset + p.size));
    if (this.device.flashSizeBytes < needed) {
      throw new FlashError("flash_too_small", `Flash is ${this.device.flashSize}, image needs ${needed / 1048576} MB`);
    }
  }

  private checkAlive(): void {
    if (this.lost) throw new FlashError("disconnected", "The USB device was disconnected");
  }

  /**
   * Write a merged image at 0x0 and verify it.
   * `cleanInstall` erases the whole flash first (including the FAT drive with the user's files).
   */
  async install(
    report: MergedImageReport,
    data: Uint8Array,
    opts: { cleanInstall: boolean; onProgress?: (p: ProgressEvent) => void },
  ): Promise<{ md5: string }> {
    if (report.flashAddress !== 0) throw new FlashError("wrong_address", "Merged images are only written at 0x0");
    if (data.length !== report.size || md5Hex(data) !== report.md5) {
      throw new FlashError("image_not_checked", "The data to write is not the analysed image");
    }
    this.assertCompatible(report);
    this.checkAlive();
    try {
      if (opts.cleanInstall) {
        opts.onProgress?.({ phase: "erasing", done: 0, total: 1 });
        await this.loader.eraseFlash();
        opts.onProgress?.({ phase: "erasing", done: 1, total: 1 });
        this.checkAlive();
      }
      const expectedMd5 = report.md5;
      await this.loader.writeFlash({
        fileArray: [{ data, address: 0x0 }],
        flashMode: "keep",
        flashFreq: "keep",
        flashSize: "keep",
        eraseAll: false,
        compress: true,
        reportProgress: (_i, written, total) => opts.onProgress?.({ phase: "writing", done: written, total }),
        // esptool-js compares this with the MD5 computed by the stub over the written range.
        calculateMD5Hash: (image) => md5Hex(image),
      });
      this.checkAlive();
      // Independent second check against the hash of the analysed, unmodified file.
      opts.onProgress?.({ phase: "verifying", done: 0, total: 1 });
      const flashMd5 = await this.loader.flashMd5sum(0x0, data.length);
      opts.onProgress?.({ phase: "verifying", done: 1, total: 1 });
      if (flashMd5 !== expectedMd5) {
        throw new FlashError("verify_failed", `Flash MD5 ${flashMd5} does not match file MD5 ${expectedMd5}`);
      }
      return { md5: flashMd5 };
    } catch (e) {
      if (this.lost) throw new FlashError("disconnected", "The USB device was disconnected", e);
      throw classify(e);
    }
  }

  /** Read the whole detected flash, checked against the MD5 computed by the chip (experimental). */
  async backup(onProgress?: (p: ProgressEvent) => void): Promise<Uint8Array> {
    const size = this.device.flashSizeBytes;
    if (!size) throw new FlashError("flash_size_unknown", "The flash size could not be detected");
    this.checkAlive();
    try {
      const data = await this.loader.readFlash(0, size, (_p, progress, total) => onProgress?.({ phase: "reading", done: progress, total }));
      if (data.length !== size) throw new FlashError("unknown", `Read ${data.length} bytes, expected ${size}`);
      this.checkAlive();
      // Independent check: the chip computes the MD5 of the same range, which must match what was received.
      onProgress?.({ phase: "verifying", done: 0, total: 1 });
      const flashMd5 = await this.loader.flashMd5sum(0, size);
      onProgress?.({ phase: "verifying", done: 1, total: 1 });
      const fileMd5 = md5Hex(data);
      if (flashMd5 !== fileMd5) {
        throw new FlashError("verify_failed", `Backup MD5 ${fileMd5} does not match flash MD5 ${flashMd5}`);
      }
      return data;
    } catch (e) {
      if (this.lost) throw new FlashError("disconnected", "The USB device was disconnected", e);
      throw classify(e);
    }
  }

  /**
   * Write a whole-flash backup back at 0x0 (checked first by restore.ts/checkBackup), then compare the MD5
   * the chip computes over the whole flash with the file's. Flash parameters are kept as in the backup.
   */
  async restore(data: Uint8Array, expectedMd5: string, onProgress?: (p: ProgressEvent) => void): Promise<{ md5: string }> {
    if (!this.device.flashSizeBytes || data.length !== this.device.flashSizeBytes) {
      throw new FlashError("image_not_checked", "A restore must cover exactly the whole flash");
    }
    if (md5Hex(data) !== expectedMd5) throw new FlashError("image_not_checked", "The data to write is not the checked backup");
    this.checkAlive();
    try {
      await this.loader.writeFlash({
        fileArray: [{ data, address: 0x0 }],
        flashMode: "keep",
        flashFreq: "keep",
        flashSize: "keep",
        eraseAll: false,
        compress: true,
        reportProgress: (_i, written, total) => onProgress?.({ phase: "writing", done: written, total }),
        calculateMD5Hash: (image) => md5Hex(image),
      });
      this.checkAlive();
      onProgress?.({ phase: "verifying", done: 0, total: 1 });
      const flashMd5 = await this.loader.flashMd5sum(0x0, data.length);
      onProgress?.({ phase: "verifying", done: 1, total: 1 });
      if (flashMd5 !== expectedMd5) throw new FlashError("verify_failed", `Flash MD5 ${flashMd5} does not match backup MD5 ${expectedMd5}`);
      return { md5: flashMd5 };
    } catch (e) {
      if (this.lost) throw new FlashError("disconnected", "The USB device was disconnected", e);
      throw classify(e);
    }
  }

  /**
   * Bluetooth build: add empty `ble` and `noserial` files to the radio's USB drive (see ble-files.ts).
   * Reads the partition table, the drive's boot sector and its root directory; writes only the 4 KB flash
   * sector(s) of the root directory that change, checks each one by MD5 and puts the original back on mismatch.
   * Throws BleFilesError when the drive is not something we can safely change (nothing is written then).
   */
  async prepareBleFiles(now = new Date()): Promise<BleFilesPlan> {
    const FLASH_SECTOR = 0x1000;
    this.checkAlive();
    try {
      const pt = await this.loader.readFlash(PARTITION_TABLE_OFFSET, 0xc00);
      const table = parsePartitionTable(pt, 0);
      if (table.md5Present && !table.md5Valid) throw new BleFilesError("unexpected_layout", "Partition table MD5 does not match");
      const ffat = findFatPartition(table.entries);
      if (ffat.offset % FLASH_SECTOR !== 0) throw new BleFilesError("unexpected_layout", "FAT partition not sector aligned");

      const boot = await this.loader.readFlash(ffat.offset, FLASH_SECTOR);
      const geo = parseBootSector(boot, ffat.size);

      const rootStart = ffat.offset + geo.rootOffset;
      const blockStart = Math.floor(rootStart / FLASH_SECTOR) * FLASH_SECTOR;
      const blockEnd = Math.ceil((rootStart + geo.rootSize) / FLASH_SECTOR) * FLASH_SECTOR;
      const before = await this.loader.readFlash(blockStart, blockEnd - blockStart);
      const rel = rootStart - blockStart;
      const plan = planBleFiles(before.slice(rel, rel + geo.rootSize), geo, now);
      if (plan.created.length === 0) return plan;

      const after = before.slice();
      after.set(plan.root, rel);
      for (let off = 0; off < after.length; off += FLASH_SECTOR) {
        const next = after.subarray(off, off + FLASH_SECTOR);
        const prev = before.subarray(off, off + FLASH_SECTOR);
        if (next.every((b, i) => b === prev[i])) continue;
        const address = blockStart + off;
        if (!(await this.writeSectorChecked(address, next))) {
          // Put the original sector back, so the drive is exactly as it was.
          await this.writeSectorChecked(address, prev);
          throw new FlashError("verify_failed", `USB drive sector at 0x${address.toString(16)} did not verify; original restored`);
        }
      }
      return plan;
    } catch (e) {
      if (e instanceof BleFilesError) throw e;
      if (this.lost) throw new FlashError("disconnected", "The USB device was disconnected", e);
      throw classify(e);
    }
  }

  private async writeSectorChecked(address: number, data: Uint8Array): Promise<boolean> {
    this.checkAlive();
    await this.loader.writeFlash({
      fileArray: [{ data: data.slice(), address }],
      flashMode: "keep",
      flashFreq: "keep",
      flashSize: "keep",
      eraseAll: false,
      compress: true,
      calculateMD5Hash: (image) => md5Hex(image),
    });
    return (await this.loader.flashMd5sum(address, data.length)) === md5Hex(data);
  }

  /** Try to restart the radio. The user is still asked to power-cycle it. */
  async reset(): Promise<void> {
    try {
      await this.loader.after("hard_reset");
    } catch {
      /* the user is told to power-cycle anyway */
    }
  }

  async close(): Promise<void> {
    if (typeof navigator !== "undefined" && navigator.serial) {
      navigator.serial.removeEventListener("disconnect", this.onSerialDisconnect);
    }
    if (typeof navigator !== "undefined" && navigator.usb) {
      navigator.usb.removeEventListener("disconnect", this.onUsbDisconnect);
    }
    await this.transport.disconnect().catch(() => undefined);
  }
}

// Compile-time guarantee that the real ESPLoader satisfies the interface used above.
type Assert<T extends LoaderLike> = T;
export type _EspLoaderSatisfiesLoaderLike = Assert<ESPLoader>;
