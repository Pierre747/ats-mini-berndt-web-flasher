import { describe, expect, it } from "vitest";
import { analyseMergedImage, md5Hex } from "../../src/firmware/image";
import { FlashError, FlasherSession, flashSizeToBytes, type LoaderLike } from "../../src/flasher/session";
import { makeMergedImage } from "../helpers/synth";

interface FakeOpts {
  chip?: string;
  flashSize?: string | undefined;
  corruptWrite?: boolean;
  failWrite?: Error;
}

function fakeLoader(o: FakeOpts = {}) {
  const flash = new Uint8Array(4 * 1024 * 1024).fill(0xff);
  const calls: string[] = [];
  const loader: LoaderLike = {
    chip: {
      CHIP_NAME: o.chip ?? "ESP32-S3",
      getChipDescription: async () => `${o.chip ?? "ESP32-S3"} (QFN56) (revision v0.2)`,
      getChipFeatures: async () => ["Wi-Fi", "BLE", "Embedded PSRAM 8MB (AP_3v3)"],
      readMac: async () => "f4:12:fa:00:00:01",
    },
    main: async () => {
      calls.push("main");
      return "ok";
    },
    detectFlashSize: async () => ("flashSize" in o ? o.flashSize : "8MB"),
    eraseFlash: async () => {
      calls.push("erase");
      flash.fill(0xff);
    },
    writeFlash: async (opts) => {
      calls.push(`write:${opts.fileArray.map((f) => f.address).join(",")}:${opts.flashSize}:${opts.flashMode}:${opts.flashFreq}:${opts.eraseAll}`);
      if (o.failWrite) throw o.failWrite;
      for (const f of opts.fileArray) {
        flash.set(f.data, f.address);
        opts.reportProgress?.(0, f.data.length, f.data.length);
      }
      if (o.corruptWrite) flash[100] ^= 1;
    },
    flashMd5sum: async (addr, size) => md5Hex(flash.subarray(addr, addr + size)),
    readFlash: async (addr, size) => flash.slice(addr, addr + size),
    after: async () => {
      calls.push("reset");
    },
  };
  return { loader, calls, flash };
}

const transport = { disconnect: async () => undefined };

async function setup(o: FakeOpts = {}) {
  const f = fakeLoader(o);
  const session = await FlasherSession.fromLoader(f.loader, transport, null);
  const image = makeMergedImage();
  const report = await analyseMergedImage(image);
  return { ...f, session, image, report };
}

describe("FlasherSession", () => {
  it("parses flash sizes", () => {
    expect(flashSizeToBytes("4MB")).toBe(4 * 1048576);
    expect(flashSizeToBytes("256KB")).toBe(262144);
    expect(flashSizeToBytes(undefined)).toBeUndefined();
  });

  it("gives up after the connect timeout, releases the port and reports a timeout", async () => {
    const { loader } = fakeLoader();
    loader.main = () => new Promise<string>(() => undefined); // no radio behind the port: never answers
    let released = 0;
    const t = { disconnect: async () => { released++; } };
    const err = await FlasherSession.connectWithTimeout(loader, t, null, 50).catch((e) => e);
    expect(err).toBeInstanceOf(FlashError);
    expect((err as FlashError).code).toBe("timeout");
    expect(released).toBe(1);
  });

  it("does not hang when releasing the port itself hangs", async () => {
    const { loader } = fakeLoader();
    loader.main = () => new Promise<string>(() => undefined);
    const t = { disconnect: () => new Promise<void>(() => undefined) };
    const started = Date.now();
    const err = await FlasherSession.connectWithTimeout(loader, t, null, 20).catch((e) => e);
    expect((err as FlashError).code).toBe("timeout");
    expect(Date.now() - started).toBeLessThan(4500);
  }, 8000);

  it("releases the port when the connection fails before the timeout", async () => {
    const { loader } = fakeLoader();
    loader.main = async () => { throw new Error("Failed to connect with the device"); };
    let released = 0;
    const err = await FlasherSession.connectWithTimeout(loader, { disconnect: async () => { released++; } }, null, 5000).catch((e) => e);
    expect(err).toBeInstanceOf(FlashError);
    expect(released).toBe(1);
  });

  it("connects normally when the radio answers in time", async () => {
    const { loader } = fakeLoader();
    const session = await FlasherSession.connectWithTimeout(loader, transport, null, 5000);
    expect(session.device.chipName).toBe("ESP32-S3");
  });

  it("writes only at 0x0, keeps header params, never erases by default, and verifies MD5", async () => {
    const { session, image, report, calls, flash } = await setup();
    const res = await session.install(report, image, { cleanInstall: false });
    expect(calls).toEqual(["main", "write:0:keep:keep:keep:false"]);
    expect(res.md5).toBe(report.md5);
    expect(flash.subarray(0, image.length)).toEqual(image);
  });

  it("erases first only when a clean install is requested", async () => {
    const { session, image, report, calls } = await setup();
    await session.install(report, image, { cleanInstall: true });
    expect(calls.slice(1)).toEqual(["erase", "write:0:keep:keep:keep:false"]);
  });

  it("fails when the written data does not match", async () => {
    const { session, image, report } = await setup({ corruptWrite: true });
    await expect(session.install(report, image, { cleanInstall: false })).rejects.toMatchObject({ code: "verify_failed" });
  });

  it("blocks non ESP32-S3 chips, unknown or too small flash", async () => {
    for (const [o, code] of [
      [{ chip: "ESP32" }, "not_esp32s3"],
      [{ flashSize: undefined }, "flash_size_unknown"],
      [{ flashSize: "2MB" }, "flash_too_small"],
    ] as const) {
      const { session, image, report, calls } = await setup(o);
      await expect(session.install(report, image, { cleanInstall: false })).rejects.toMatchObject({ code });
      expect(calls).toEqual(["main"]);
    }
  });

  it("refuses data that is not the analysed image", async () => {
    const { session, image, report } = await setup();
    const other = image.slice();
    other[0x9000] = 0;
    await expect(session.install(report, other, { cleanInstall: false })).rejects.toMatchObject({ code: "image_not_checked" });
  });

  it("maps communication errors to understandable codes", async () => {
    const { session, image, report } = await setup({ failWrite: new Error("The device has been lost.") });
    const err = await session.install(report, image, { cleanInstall: false }).catch((e) => e);
    expect(err).toBeInstanceOf(FlashError);
    expect(err.code).toBe("disconnected");
  });

  it("reads the whole detected flash for a backup and checks it against the chip's MD5", async () => {
    const { session } = await setup({ flashSize: "4MB" });
    const data = await session.backup();
    expect(data.length).toBe(4 * 1048576);
  });

  it("rejects a backup whose content differs from the flash", async () => {
    const { session, loader } = await setup({ flashSize: "4MB" });
    const read = loader.readFlash.bind(loader);
    loader.readFlash = async (a, n) => {
      const d = await read(a, n);
      d[5] ^= 1;
      return d;
    };
    await expect(session.backup()).rejects.toMatchObject({ code: "verify_failed" });
  });

  it("restores a whole-flash backup at 0x0 with flash parameters kept, and checks the whole flash", async () => {
    const { session, calls, flash } = await setup({ flashSize: "4MB" });
    const data = new Uint8Array(4 * 1048576).fill(0x5a);
    const { md5 } = await session.restore(data, md5Hex(data));
    expect(md5).toBe(md5Hex(data));
    expect(calls).toContain("write:0:keep:keep:keep:false");
    expect(flash[123]).toBe(0x5a);
  });

  it("refuses to restore anything but the checked, whole-flash data", async () => {
    const { session, calls } = await setup({ flashSize: "4MB" });
    const data = new Uint8Array(4 * 1048576).fill(0x5a);
    await expect(session.restore(data.subarray(0, 1024), md5Hex(data))).rejects.toMatchObject({ code: "image_not_checked" });
    await expect(session.restore(data, "0".repeat(32))).rejects.toMatchObject({ code: "image_not_checked" });
    expect(calls.some((c) => c.startsWith("write"))).toBe(false);
  });

  it("reports a restore whose written data does not verify", async () => {
    const { session } = await setup({ flashSize: "4MB", corruptWrite: true });
    const data = new Uint8Array(4 * 1048576).fill(0x5a);
    await expect(session.restore(data, md5Hex(data))).rejects.toMatchObject({ code: "verify_failed" });
  });
});
