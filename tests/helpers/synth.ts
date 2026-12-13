/**
 * Builders for synthetic ESP32-S3 images. They reproduce only the structure the
 * flasher checks; no upstream firmware bytes are used or committed.
 */
import { createHash } from "node:crypto";
import { zipSync, type Zippable } from "fflate";

export interface Segment {
  addr: number;
  data: Uint8Array;
}

export interface ImageOptions {
  chipId?: number;
  flashSizeNibble?: number; // 2 = 4MB
  segments: Segment[];
  hashAppended?: boolean;
  appDesc?: boolean;
  corruptChecksum?: boolean;
  corruptHash?: boolean;
}

const le32 = (n: number) => new Uint8Array([n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff]);

export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function filled(len: number, value = 0xff): Uint8Array {
  return new Uint8Array(len).fill(value);
}

export function makeEspImage(opts: ImageOptions): Uint8Array {
  const header = new Uint8Array(24);
  header[0] = 0xe9;
  header[1] = opts.segments.length;
  header[2] = 2; // DIO
  header[3] = ((opts.flashSizeNibble ?? 2) << 4) | 0x0f; // 4MB, 80m
  header.set(le32(0x403c98d4), 4);
  header[8] = 0xee;
  const chip = opts.chipId ?? 9;
  header[12] = chip & 0xff;
  header[13] = chip >> 8;
  header[17] = 0xff;
  header[18] = 0xff;
  header[23] = opts.hashAppended === false ? 0 : 1;

  const segs: Uint8Array[] = [];
  let checksum = 0xef;
  opts.segments.forEach((s, i) => {
    let data = s.data;
    if (i === 0 && opts.appDesc) {
      data = concat(le32(0xabcd5432), data);
    }
    for (const b of data) checksum ^= b;
    segs.push(concat(le32(s.addr), le32(data.length), data));
  });
  const body = concat(header, ...segs);
  const pad = 15 - (body.length % 16);
  const withChecksum = concat(body, filled(pad, 0), new Uint8Array([opts.corruptChecksum ? checksum ^ 1 : checksum]));
  if (opts.hashAppended === false) return withChecksum;
  const digest = new Uint8Array(createHash("sha256").update(withChecksum).digest());
  if (opts.corruptHash) digest[0] ^= 0xff;
  return concat(withChecksum, digest);
}

export interface PartitionSpec {
  label: string;
  type: number;
  subtype: number;
  offset: number;
  size: number;
}

export const DEFAULT_PARTITIONS: PartitionSpec[] = [
  { label: "nvs", type: 1, subtype: 0x02, offset: 0x9000, size: 0x5000 },
  { label: "otadata", type: 1, subtype: 0x00, offset: 0xe000, size: 0x2000 },
  { label: "app0", type: 0, subtype: 0x10, offset: 0x10000, size: 0x140000 },
  { label: "app1", type: 0, subtype: 0x11, offset: 0x150000, size: 0x140000 },
  { label: "ffat", type: 1, subtype: 0x81, offset: 0x290000, size: 0x160000 },
  { label: "coredump", type: 1, subtype: 0x03, offset: 0x3f0000, size: 0x10000 },
];

export function makePartitionTable(parts: PartitionSpec[] = DEFAULT_PARTITIONS, opts: { md5?: boolean; corruptMd5?: boolean } = {}): Uint8Array {
  const entries = parts.map((p) => {
    const e = new Uint8Array(32);
    e[0] = 0xaa;
    e[1] = 0x50;
    e[2] = p.type;
    e[3] = p.subtype;
    e.set(le32(p.offset), 4);
    e.set(le32(p.size), 8);
    e.set(new TextEncoder().encode(p.label).subarray(0, 16), 12);
    return e;
  });
  const table = concat(...entries);
  if (opts.md5 === false) return concat(table, filled(32));
  const md5 = new Uint8Array(createHash("md5").update(table).digest());
  if (opts.corruptMd5) md5[0] ^= 0xff;
  const md5Entry = concat(new Uint8Array([0xeb, 0xeb]), filled(14), md5);
  return concat(table, md5Entry, filled(32));
}

export interface MergedOptions {
  bootloader?: Partial<ImageOptions>;
  app?: Partial<ImageOptions>;
  partitions?: PartitionSpec[];
  partitionOpts?: { md5?: boolean; corruptMd5?: boolean };
  appSize?: number;
}

export function makeMergedImage(o: MergedOptions = {}): Uint8Array {
  const boot = makeEspImage({
    segments: [
      { addr: 0x3fce3808, data: filled(0x44c, 0x11) },
      { addr: 0x403c9700, data: filled(0x200, 0x22) },
    ],
    ...o.bootloader,
  });
  const pt = makePartitionTable(o.partitions, o.partitionOpts);
  const app = makeEspImage({
    segments: [
      { addr: 0x3c070020, data: filled(o.appSize ?? 0x4000, 0x33) },
      { addr: 0x42000020, data: filled(0x2000, 0x44) },
    ],
    appDesc: true,
    ...o.app,
  });
  const image = filled(0x10000 + app.length);
  image.set(boot, 0);
  image.set(pt, 0x8000);
  image.set(app, 0x10000);
  return image;
}

export function makeZip(files: Record<string, Uint8Array>): Uint8Array {
  return zipSync(files as Zippable, { level: 6 });
}
