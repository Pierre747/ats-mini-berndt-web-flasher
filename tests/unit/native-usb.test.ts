import { describe, expect, it } from "vitest";
import { NativeUsbSerialPort, fromBase64, nativeUsbAvailable, toBase64, type AtsUsbBridge, type NativeUsbEvent } from "../../src/flasher/native-usb";
import { detectSerialSupport } from "../../src/flasher/support";

/** A stand-in for the Android app's UsbBridge (android/app/.../UsbBridge.java). */
function fakeApp() {
  const calls: string[] = [];
  const written: Uint8Array[] = [];
  const host: { AtsUsb?: AtsUsbBridge; __atsUsb?: (ev: NativeUsbEvent) => void } = {};
  host.AtsUsb = {
    request: () => calls.push("request"),
    open: (baud) => (calls.push(`open ${baud}`), ""),
    setSignals: (dtr, rts) => (calls.push(`signals ${dtr} ${rts}`), ""),
    write: (b64) => (written.push(fromBase64(b64)), ""),
    close: () => calls.push("close"),
  };
  const send = (ev: NativeUsbEvent) => host.__atsUsb!(ev);
  return { host, calls, written, send };
}

describe("Android app USB bridge", () => {
  it("round-trips bytes through base64, also past one chunk", () => {
    const big = new Uint8Array(0x8000 * 2 + 17).map((_, i) => (i * 7) & 255);
    expect(fromBase64(toBase64(big))).toEqual(big);
    expect(toBase64(new Uint8Array())).toBe("");
  });

  it("is only used inside the app, before WebUSB or Web Serial", () => {
    expect(nativeUsbAvailable({})).toBe(false);
    const { host } = fakeApp();
    expect(nativeUsbAvailable(host)).toBe(true);
    const win = { isSecureContext: true, navigator: { userAgent: "Mozilla/5.0 (Linux; Android 14) wv" } as Navigator, AtsUsb: host.AtsUsb };
    expect(detectSerialSupport(win)).toMatchObject({ supported: true, reason: "ok_usb", link: "native" });
    expect(detectSerialSupport({ ...win, isSecureContext: false }).link).toBeNull();
  });

  it("asks the app for the radio and resolves with its ids, or rejects when refused", async () => {
    const app = fakeApp();
    const p = NativeUsbSerialPort.request(app.host);
    expect(app.calls).toEqual(["request"]);
    app.send({ type: "permission", ok: true, vid: 0x303a, pid: 0x1001 });
    expect((await p).getInfo()).toEqual({ usbVendorId: 0x303a, usbProductId: 0x1001 });

    const refused = NativeUsbSerialPort.request(app.host);
    app.send({ type: "permission", ok: false, error: "no_device" });
    await expect(refused).rejects.toThrow("No device selected.");
  });

  it("opens, passes DTR/RTS, writes, and streams bytes from the app", async () => {
    const app = fakeApp();
    const req = NativeUsbSerialPort.request(app.host);
    app.send({ type: "permission", ok: true, vid: 0x303a, pid: 0x1001 });
    await req;
    const port = new NativeUsbSerialPort(0x303a, 0x1001, app.host.AtsUsb);
    await port.open({ baudRate: 115200 });
    await port.setSignals({ dataTerminalReady: true });
    await port.setSignals({ requestToSend: true });
    expect(app.calls.slice(1)).toEqual(["open 115200", "signals false false", "signals true false", "signals true true"]);

    const writer = port.writable!.getWriter();
    await writer.write(new Uint8Array([0xc0, 0x00, 0xc0]));
    writer.releaseLock();
    expect(app.written).toEqual([new Uint8Array([0xc0, 0x00, 0xc0])]);

    const reader = port.readable!.getReader();
    app.send({ type: "data", b64: toBase64(new Uint8Array([1, 2, 3])) });
    expect((await reader.read()).value).toEqual(new Uint8Array([1, 2, 3]));

    app.send({ type: "detached" });
    await expect(reader.read()).rejects.toThrow("lost");
    expect(port.lost).toBe(true);
    await port.close();
    expect(app.calls.at(-1)).toBe("close");
  });

  it("reports the app's errors", async () => {
    const app = fakeApp();
    app.host.AtsUsb!.open = () => "Failed to open: the USB interface is in use by another app";
    const port = new NativeUsbSerialPort(0x303a, 0x1001, app.host.AtsUsb);
    await expect(port.open()).rejects.toThrow("in use by another app");
  });
});
