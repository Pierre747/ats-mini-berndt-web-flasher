import { describe, expect, it } from "vitest";
import { ArchiveError, ARCHIVE_LIMITS, extractFirmwareBinary, isUnsafePath } from "../../src/firmware/archive";
import { filled, makeMergedImage, makeZip } from "../helpers/synth";

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ArchiveError);
    return (e as ArchiveError).code;
  }
  throw new Error("expected an ArchiveError");
};

describe("extractFirmwareBinary", () => {
  it("extracts the single .bin and small text notes", () => {
    const bin = makeMergedImage();
    const zip = makeZip({ "targetRemoteNoBLE.bin": bin, "SUCCESS.txt": new TextEncoder().encode("SUCCESS\r\nnov 26 TinySA support\r\n") });
    const out = extractFirmwareBinary(zip);
    expect(out.name).toBe("targetRemoteNoBLE.bin");
    expect(out.data).toEqual(bin);
    expect(out.notes["SUCCESS.txt"]).toContain("nov 26 TinySA support");
  });
  it("handles a renamed binary (file names may change upstream)", () => {
    const zip = makeZip({ "targetSomethingNew.bin": makeMergedImage() });
    expect(extractFirmwareBinary(zip).name).toBe("targetSomethingNew.bin");
  });
  it("uses catalogue names to resolve several binaries, otherwise refuses", () => {
    const zip = makeZip({ "a.bin": makeMergedImage(), "targetBLEtest.bin": makeMergedImage() });
    expect(extractFirmwareBinary(zip, ["targetBLEtest.bin"]).name).toBe("targetBLEtest.bin");
    expect(code(() => extractFirmwareBinary(zip))).toBe("ambiguous_binary");
  });
  it("rejects non-ZIP data, archives without binaries, and corrupt archives", () => {
    expect(code(() => extractFirmwareBinary(filled(100, 0)))).toBe("not_a_zip");
    expect(code(() => extractFirmwareBinary(makeZip({ "readme.txt": filled(10, 65) })))).toBe("no_binary");
    const broken = makeZip({ "x.bin": makeMergedImage() }).slice(0, 200);
    expect(code(() => extractFirmwareBinary(broken))).toBe("corrupt_archive");
  });
  it("rejects path traversal and absolute paths", () => {
    expect(code(() => extractFirmwareBinary(makeZip({ "../evil.bin": filled(10) })))).toBe("unsafe_path");
    expect(isUnsafePath("/etc/passwd")).toBe(true);
    expect(isUnsafePath("C:/x.bin")).toBe(true);
    expect(isUnsafePath("a\\b.bin")).toBe(true);
    expect(isUnsafePath("folder/target.bin")).toBe(false);
  });
  it("enforces size and entry limits", () => {
    const many: Record<string, Uint8Array> = {};
    for (let i = 0; i <= ARCHIVE_LIMITS.maxEntries; i++) many[`f${i}.txt`] = filled(1, 65);
    expect(code(() => extractFirmwareBinary(makeZip(many)))).toBe("too_many_entries");
    const big = makeZip({ "big.bin": filled(ARCHIVE_LIMITS.maxBinaryBytes + 16, 0) });
    expect(code(() => extractFirmwareBinary(big))).toBe("binary_too_large");
    expect(code(() => extractFirmwareBinary(filled(ARCHIVE_LIMITS.maxArchiveBytes + 1, 0x50)))).toBe("archive_too_large");
  });
});
