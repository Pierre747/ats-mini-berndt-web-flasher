import { describe, expect, it } from "vitest";
import { Transport } from "esptool-js";
import { findCdcLayout, UsbCdcSerialPort, type UsbDeviceLike } from "../../src/flasher/webusb-cdc";
import { detectSerialSupport } from "../../src/flasher/support";

const ep = (endpointNumber: number, direction: "in" | "out", type: "bulk" | "interrupt") => ({ endpointNumber, direction, type, packetSize: 64 });
const iface = (interfaceNumber: number, interfaceClass: number, endpoints: ReturnType<typeof ep>[]) => ({
  interfaceNumber,
  claimed: false,
  alternate: { alternateSetting: 0, interfaceClass, interfaceSubclass: 0, interfaceProtocol: 0, endpoints },
  alternates: [{ alternateSetting: 0, interfaceClass, interfaceSubclass: 0, interfaceProtocol: 0, endpoints }],
});

/** The ESP32-S3 USB-Serial/JTAG descriptors: CDC comm (0), CDC data (1), vendor JTAG (2). */
const S3_CONFIG = {
  configurationValue: 1,
  interfaces: [iface(0, 0x02, [ep(2, "in", "interrupt")]), iface(1, 0x0a, [ep(1, "out", "bulk"), ep(1, "in", "bulk")]), iface(2, 0xff, [ep(2, "out", "bulk"), ep(3, "in", "bulk")])],
} as unknown as USBConfiguration;

function fakeDevice() {
  const calls: string[] = [];
  const control: { request: number; value: number; index: number; data?: number[] }[] = [];
  const written: number[][] = [];
  const incoming: Uint8Array[] = [];
  let wake: (() => void) | null = null;
  const dev = {
    vendorId: 0x303a,
    productId: 0x1001,
    opened: false,
    configuration: S3_CONFIG,
    async open() {
      dev.opened = true;
      calls.push("open");
    },
    async close() {
      dev.opened = false;
      calls.push("close");
      wake?.();
    },
    async selectConfiguration() {},
    async claimInterface(n: number) {
      calls.push(`claim ${n}`);
    },
    async releaseInterface(n: number) {
      calls.push(`release ${n}`);
    },
    async controlTransferOut(setup: USBControlTransferParameters, data?: BufferSource) {
      control.push({ request: setup.request, value: setup.value, index: setup.index, data: data ? [...new Uint8Array(data as ArrayBuffer)] : undefined });
      return { status: "ok", bytesWritten: 0 } as USBOutTransferResult;
    },
    async transferIn(endpoint: number, length: number) {
      expect(endpoint).toBe(1);
      expect(length).toBe(64);
      while (!incoming.length && dev.opened) await new Promise<void>((r) => (wake = r));
      if (!dev.opened) throw new Error("device closed");
      const d = incoming.shift()!;
      return { status: "ok", data: new DataView(d.buffer) } as USBInTransferResult;
    },
    async transferOut(endpoint: number, data: BufferSource) {
      expect(endpoint).toBe(1);
      written.push([...new Uint8Array(data as ArrayBuffer)]);
      return { status: "ok", bytesWritten: (data as Uint8Array).byteLength } as USBOutTransferResult;
    },
    async clearHalt() {},
  };
  const push = (b: number[]) => {
    incoming.push(new Uint8Array(b));
    wake?.();
  };
  return { dev: dev as unknown as UsbDeviceLike & { opened: boolean }, calls, control, written, push };
}

describe("WebUSB CDC adapter for the ESP32-S3 USB port", () => {
  it("finds the CDC interfaces and ignores the JTAG one", () => {
    expect(findCdcLayout(S3_CONFIG)).toEqual({ comm: 0, data: 1, epIn: 1, epOut: 1 });
    expect(findCdcLayout(null)).toBeNull();
  });

  it("opens, sets line coding and lines, reads, writes and closes", async () => {
    const f = fakeDevice();
    const port = new UsbCdcSerialPort(f.dev);
    expect(port.getInfo()).toEqual({ usbVendorId: 0x303a, usbProductId: 0x1001 });
    await port.open({ baudRate: 115200 });
    expect(f.calls).toEqual(["open", "claim 0", "claim 1"]);
    expect(f.control[0]).toEqual({ request: 0x20, value: 0, index: 0, data: [0x00, 0xc2, 0x01, 0x00, 0, 0, 8] });
    expect(f.control[1]).toMatchObject({ request: 0x22, value: 0, index: 0 });

    await port.setSignals({ dataTerminalReady: true });
    await port.setSignals({ requestToSend: true });
    await port.setSignals({ dataTerminalReady: false });
    expect(f.control.slice(2).map((c) => c.value)).toEqual([1, 3, 2]);

    const reader = port.readable!.getReader();
    f.push([0xc0, 0x01]);
    expect([...(await reader.read()).value!]).toEqual([0xc0, 0x01]);
    reader.releaseLock();
    const writer = port.writable!.getWriter();
    await writer.write(new Uint8Array([1, 2, 3]));
    writer.releaseLock();
    expect(f.written).toEqual([[1, 2, 3]]);

    await port.close();
    expect(f.calls.slice(-3)).toEqual(["release 1", "release 0", "close"]);
    expect(port.readable).toBeNull();
  });

  it("refuses a device without a serial interface", async () => {
    const f = fakeDevice();
    (f.dev as { configuration: unknown }).configuration = { configurationValue: 1, interfaces: [S3_CONFIG.interfaces[2]] };
    await expect(new UsbCdcSerialPort(f.dev).open()).rejects.toThrow(/Failed to open/);
  });

  it("works under esptool-js Transport: identifies the USB-Serial/JTAG port and drives the lines", async () => {
    const f = fakeDevice();
    const port = new UsbCdcSerialPort(f.dev);
    const t = new Transport(port as unknown as SerialPort, false);
    expect(t.getPid()).toBe(0x1001);
    await t.connect(115200);
    await t.setRTS(true);
    await t.setDTR(true);
    expect(f.control.at(-1)!.value).toBe(3);
    await t.changeBaudrate(921600); // in place, no reopen
    expect(f.calls.filter((c) => c === "open")).toHaveLength(1);
    expect(f.control.at(-1)!.data!.slice(0, 4)).toEqual([0x00, 0x10, 0x0e, 0x00]);
    await t.disconnect();
    expect(f.dev.opened).toBe(false);
  });
});

describe("Choosing the link", () => {
  const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36";
  const DESKTOP = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36";
  const win = (ua: string, opts: { serial?: boolean; usb?: boolean; search?: string }) =>
    ({
      isSecureContext: true,
      location: { search: opts.search ?? "" },
      navigator: { userAgent: ua, ...(opts.serial ? { serial: {} } : {}), ...(opts.usb ? { usb: {} } : {}) },
    }) as unknown as Window;

  it("keeps Web Serial on desktop, even with ?android", () => {
    expect(detectSerialSupport(win(DESKTOP, { serial: true, usb: true, search: "?android" })).link).toBe("serial");
  });
  it("uses WebUSB on Android only with the test address while it is not public", () => {
    expect(detectSerialSupport(win(ANDROID, { usb: true })).reason).toBe("no_web_serial");
    expect(detectSerialSupport(win(ANDROID, { usb: true, search: "?android" })).link).toBe("usb");
    // Chrome 148+ on Android may also expose Web Serial: WebUSB is still preferred there.
    expect(detectSerialSupport(win(ANDROID, { serial: true, usb: true, search: "?android" })).link).toBe("usb");
    expect(detectSerialSupport(win(ANDROID, { serial: true, usb: true })).link).toBe("serial");
  });
});
