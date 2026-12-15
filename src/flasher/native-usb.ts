/**
 * A SerialPort look-alike over the Android app's own USB code (android/, class UsbBridge).
 *
 * Android's WebView has neither Web Serial nor WebUSB, so the app drives the radio's USB port itself
 * (USB host API, the same CDC-ACM requests as webusb-cdc.ts) and exposes a tiny bridge to the page:
 *   window.AtsUsb.request()                -> answer later as event {type:"permission", ok, vid, pid, error?}
 *   window.AtsUsb.open(baud)               -> "" or an error message
 *   window.AtsUsb.setSignals(dtr, rts)     -> "" or an error message
 *   window.AtsUsb.write(base64)            -> "" or an error message
 *   window.AtsUsb.close()
 * Bytes from the radio arrive as events {type:"data", b64} and an unplugged radio as {type:"detached"},
 * through window.__atsUsb(event). Only present inside the app: browsers keep Web Serial or WebUSB.
 */

export interface AtsUsbBridge {
  request(): void;
  open(baudRate: number): string;
  setSignals(dtr: boolean, rts: boolean): string;
  write(b64: string): string;
  close(): void;
}

export type NativeUsbEvent =
  | { type: "permission"; ok: boolean; vid?: number; pid?: number; error?: string }
  | { type: "data"; b64: string }
  | { type: "detached" }
  | { type: "error"; message: string };

type Host = { AtsUsb?: AtsUsbBridge; __atsUsb?: (ev: NativeUsbEvent) => void };
const host = (): Host => globalThis as unknown as Host;

export function nativeUsbAvailable(h: Host = host()): boolean {
  return typeof h.AtsUsb?.request === "function";
}

export function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** The one port of the app (one radio at a time); events from the app are routed to it. */
let current: NativeUsbSerialPort | null = null;
let pendingRequest: { resolve: (p: NativeUsbSerialPort) => void; reject: (e: Error) => void } | null = null;

function onNativeEvent(ev: NativeUsbEvent): void {
  if (ev.type === "permission") {
    const req = pendingRequest;
    pendingRequest = null;
    if (!req) return;
    if (ev.ok) req.resolve(new NativeUsbSerialPort(ev.vid ?? 0x303a, ev.pid ?? 0x1001));
    else req.reject(new DOMException(ev.error === "no_device" ? "No device selected." : ev.error || "USB access refused", "NotFoundError"));
    return;
  }
  current?.handle(ev);
}

export class NativeUsbSerialPort {
  readable: ReadableStream<Uint8Array> | null = null;
  writable: WritableStream<Uint8Array> | null = null;
  /** Set when the radio was unplugged while open. */
  lost = false;
  private controller: ReadableStreamDefaultController<Uint8Array> | null = null;
  private dtr = false;
  private rts = false;

  constructor(
    readonly vendorId: number,
    readonly productId: number,
    private readonly bridge: AtsUsbBridge | undefined = host().AtsUsb,
  ) {}

  /** Ask Android for access to the radio (a system dialog the first time). Must follow a user gesture. */
  static request(h: Host = host()): Promise<NativeUsbSerialPort> {
    if (!h.AtsUsb) return Promise.reject(new Error("USB bridge unavailable"));
    h.__atsUsb = onNativeEvent;
    return new Promise((resolve, reject) => {
      pendingRequest?.reject(new DOMException("Superseded", "AbortError"));
      pendingRequest = { resolve, reject };
      h.AtsUsb!.request();
    });
  }

  getInfo(): SerialPortInfo {
    return { usbVendorId: this.vendorId, usbProductId: this.productId };
  }

  private call(result: string): void {
    if (result) throw new Error(result);
  }

  async open(options: { baudRate?: number } = {}): Promise<void> {
    if (!this.bridge) throw new Error("USB bridge unavailable");
    current = this;
    this.lost = false;
    this.call(this.bridge.open(options.baudRate ?? 115200));
    await this.setSignals({ dataTerminalReady: false, requestToSend: false });
    this.readable = new ReadableStream<Uint8Array>({
      start: (controller) => {
        this.controller = controller;
      },
      cancel: () => {
        this.controller = null;
      },
    });
    this.writable = new WritableStream<Uint8Array>({
      write: (chunk) => this.call(this.bridge!.write(toBase64(chunk))),
    });
  }

  async setSignals(signals: { dataTerminalReady?: boolean; requestToSend?: boolean; break?: boolean }): Promise<void> {
    if (signals.dataTerminalReady !== undefined) this.dtr = signals.dataTerminalReady;
    if (signals.requestToSend !== undefined) this.rts = signals.requestToSend;
    this.call(this.bridge!.setSignals(this.dtr, this.rts));
  }

  async setBaudRate(): Promise<void> {
    /* the radio's USB-Serial/JTAG port ignores the rate */
  }

  async close(): Promise<void> {
    try {
      this.controller?.close();
    } catch {
      /* already closed */
    }
    this.controller = null;
    this.readable = null;
    this.writable = null;
    if (current === this) current = null;
    this.bridge?.close();
  }

  /** Events from the app for this port. */
  handle(ev: NativeUsbEvent): void {
    if (ev.type === "data") {
      try {
        this.controller?.enqueue(fromBase64(ev.b64));
      } catch {
        /* stream closed meanwhile */
      }
    } else if (ev.type === "detached" || ev.type === "error") {
      this.lost = ev.type === "detached";
      try {
        this.controller?.error(new Error(ev.type === "error" ? ev.message : "The device has been lost."));
      } catch {
        /* already closed */
      }
      this.controller = null;
    }
  }
}

/** Test hook: the same routing as the app's events. */
export const __test = { onNativeEvent };
