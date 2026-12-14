/**
 * A SerialPort look-alike over WebUSB for the ESP32-S3's own USB port (USB-Serial/JTAG, 303a:1001).
 *
 * Chrome on Android has WebUSB but (until recent versions, and only on some devices) no Web Serial.
 * The radio's USB port is a standard CDC-ACM serial device, so esptool-js can drive it through this
 * adapter: bulk endpoints of the CDC data interface for the bytes, class requests on the CDC
 * communication interface for the baud rate and the DTR/RTS lines (used by the reset into download mode).
 *
 * On desktop systems the operating system's serial driver owns the device and the claim fails:
 * desktops keep using Web Serial.
 */

export const ESPRESSIF_VID = 0x303a;

const CDC_COMM_CLASS = 0x02;
const CDC_DATA_CLASS = 0x0a;
const SET_LINE_CODING = 0x20;
const SET_CONTROL_LINE_STATE = 0x22;
/** One full-speed bulk packet: a transfer always ends after it, so a read never waits for more data than was sent. */
const READ_SIZE = 64;

/** The parts of a WebUSB device this adapter uses (lets tests use a fake). */
export type UsbDeviceLike = Pick<
  USBDevice,
  | "vendorId"
  | "productId"
  | "opened"
  | "configuration"
  | "open"
  | "close"
  | "selectConfiguration"
  | "claimInterface"
  | "releaseInterface"
  | "controlTransferOut"
  | "transferIn"
  | "transferOut"
  | "clearHalt"
>;

interface CdcLayout {
  comm: number;
  data: number;
  epIn: number;
  epOut: number;
}

/** Find the CDC communication interface and the data interface with its bulk IN/OUT endpoints. */
export function findCdcLayout(config: USBConfiguration | null | undefined): CdcLayout | null {
  if (!config) return null;
  let comm: number | null = null;
  let data: Omit<CdcLayout, "comm"> | null = null;
  for (const iface of config.interfaces) {
    for (const alt of iface.alternates) {
      if (alt.interfaceClass === CDC_COMM_CLASS && comm === null) comm = iface.interfaceNumber;
      if (alt.interfaceClass === CDC_DATA_CLASS && data === null) {
        const epIn = alt.endpoints.find((e) => e.type === "bulk" && e.direction === "in");
        const epOut = alt.endpoints.find((e) => e.type === "bulk" && e.direction === "out");
        if (epIn && epOut) data = { data: iface.interfaceNumber, epIn: epIn.endpointNumber, epOut: epOut.endpointNumber };
      }
    }
  }
  return comm !== null && data ? { comm, ...data } : null;
}

export class UsbCdcSerialPort {
  readable: ReadableStream<Uint8Array> | null = null;
  writable: WritableStream<Uint8Array> | null = null;
  private layout: CdcLayout | null = null;
  private dtr = false;
  private rts = false;
  private running = false;
  private control: Promise<unknown> = Promise.resolve();

  constructor(readonly device: UsbDeviceLike) {}

  /** Ask the user to pick the radio (only Espressif devices are listed). Must run in a click handler. */
  static async request(usb: USB = navigator.usb): Promise<UsbCdcSerialPort> {
    const device = await usb.requestDevice({ filters: [{ vendorId: ESPRESSIF_VID }] });
    return new UsbCdcSerialPort(device);
  }

  getInfo(): SerialPortInfo {
    return { usbVendorId: this.device.vendorId, usbProductId: this.device.productId };
  }

  async open(options: { baudRate?: number } = {}): Promise<void> {
    if (this.device.opened) await this.close();
    await this.device.open();
    if (!this.device.configuration) await this.device.selectConfiguration(1);
    const layout = findCdcLayout(this.device.configuration);
    if (!layout) {
      await this.device.close().catch(() => undefined);
      throw new Error("Failed to open: no USB serial (CDC) interface on this device");
    }
    try {
      await this.device.claimInterface(layout.comm);
      if (layout.data !== layout.comm) await this.device.claimInterface(layout.data);
    } catch (e) {
      await this.device.close().catch(() => undefined);
      throw new Error(`Failed to open: the USB interface is in use by another driver or app (${e instanceof Error ? e.message : String(e)})`);
    }
    this.layout = layout;
    await this.setBaudRate(options.baudRate ?? 115200);
    await this.setSignals({ dataTerminalReady: false, requestToSend: false });
    this.createStreams();
  }

  /** CDC SET_LINE_CODING. The USB-Serial/JTAG port ignores the rate, but a CDC device expects the request. */
  async setBaudRate(baudRate: number): Promise<void> {
    const coding = new Uint8Array(7);
    new DataView(coding.buffer).setUint32(0, baudRate, true);
    coding[6] = 8; // 8 data bits, 1 stop bit, no parity
    await this.classOut(SET_LINE_CODING, 0, coding);
  }

  async setSignals(signals: { dataTerminalReady?: boolean; requestToSend?: boolean; break?: boolean }): Promise<void> {
    if (signals.dataTerminalReady !== undefined) this.dtr = signals.dataTerminalReady;
    if (signals.requestToSend !== undefined) this.rts = signals.requestToSend;
    await this.classOut(SET_CONTROL_LINE_STATE, (this.dtr ? 1 : 0) | (this.rts ? 2 : 0));
  }

  async close(): Promise<void> {
    this.running = false;
    this.readable = null;
    this.writable = null;
    const layout = this.layout;
    this.layout = null;
    if (!this.device.opened) return;
    if (layout) {
      for (const n of new Set([layout.data, layout.comm])) await this.device.releaseInterface(n).catch(() => undefined);
    }
    await this.device.close().catch(() => undefined);
  }

  /** Class requests are serialised: the reset sequence sends several in a row. */
  private async classOut(request: number, value: number, data?: Uint8Array<ArrayBuffer>): Promise<void> {
    const layout = this.layout;
    if (!layout) throw new Error("The USB device is not open");
    const run = this.control.then(async () => {
      const setup: USBControlTransferParameters = { requestType: "class", recipient: "interface", request, value, index: layout.comm };
      const result = await this.device.controlTransferOut(setup, data);
      if (result.status !== "ok") throw new Error(`USB control request 0x${request.toString(16)} failed: ${result.status}`);
    });
    this.control = run.catch(() => undefined);
    await run;
  }

  private createStreams(): void {
    const { epIn, epOut } = this.layout!;
    this.running = true;
    this.readable = new ReadableStream<Uint8Array>({
      pull: async (controller) => {
        while (this.running && this.device.opened) {
          let result: USBInTransferResult;
          try {
            result = await this.device.transferIn(epIn, READ_SIZE);
          } catch (e) {
            if (!this.running || !this.device.opened) return;
            throw e;
          }
          if (result.status === "stall") {
            await this.device.clearHalt("in", epIn);
            continue;
          }
          if (result.data && result.data.byteLength > 0) {
            controller.enqueue(new Uint8Array(result.data.buffer.slice(result.data.byteOffset, result.data.byteOffset + result.data.byteLength)));
            return;
          }
        }
      },
      cancel: () => {
        this.running = false;
      },
    });
    this.writable = new WritableStream<Uint8Array>({
      write: async (chunk) => {
        const result = await this.device.transferOut(epOut, chunk as Uint8Array<ArrayBuffer>);
        if (result.status !== "ok") throw new Error(`USB write failed: ${result.status}`);
      },
    });
  }
}
