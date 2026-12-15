import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { RestoreError, checkBackup, macFromBackupName, parseShaFile, shaFileText } from "../../src/flasher/restore";
import { filled, makeMergedImage } from "../helpers/synth";

const MB4 = 4 * 1024 * 1024;
const device = { flashSizeBytes: MB4, mac: "f4:12:fa:00:00:01" };
/** A synthetic "whole flash" backup: a merged image padded with 0xFF to 4 MB. No real backup is used. */
function backup(o: Parameters<typeof makeMergedImage>[0] = {}): Uint8Array {
  const img = makeMergedImage(o);
  const flash = filled(MB4);
  flash.set(img, 0);
  return flash;
}
const sha = (d: Uint8Array) => createHash("sha256").update(d).digest("hex");
const NAME = "ats-mini-backup-f412fa000001-2026-12-15-11-50-00.bin";

describe("restore checks", () => {
  it("accepts a whole-flash backup of this radio, with its .sha256", async () => {
    const data = backup();
    const c = await checkBackup(data, NAME, device, shaFileText(sha(data), NAME));
    expect(c).toMatchObject({ size: MB4, sha256: sha(data), macInName: "f412fa000001", sameRadio: true, shaFileMatches: true });
  });

  it("works without .sha256 and without a MAC in the name (e.g. an esptool backup)", async () => {
    const c = await checkBackup(backup(), "my-radio.bin", device);
    expect(c.sameRadio).toBeNull();
    expect(c.shaFileMatches).toBeNull();
  });

  it("flags a backup from another radio", async () => {
    const c = await checkBackup(backup(), NAME.replace("f412fa000001", "aabbccddeeff"), device);
    expect(c.sameRadio).toBe(false);
  });

  it("refuses a file that is not the size of the flash (e.g. a firmware image)", async () => {
    await expect(checkBackup(makeMergedImage(), NAME, device)).rejects.toMatchObject({ code: "size_mismatch" });
    await expect(checkBackup(backup(), NAME, { ...device, flashSizeBytes: undefined })).rejects.toMatchObject({ code: "size_mismatch" });
  });

  it("refuses blank or damaged data", async () => {
    await expect(checkBackup(filled(MB4), NAME, device)).rejects.toMatchObject({ code: "not_a_backup" });
    const bad = backup();
    bad[0x20] ^= 0xff; // inside the bootloader's first segment: checksum fails
    await expect(checkBackup(bad, NAME, device)).rejects.toMatchObject({ code: "not_a_backup" });
    const noPt = backup();
    noPt.fill(0xff, 0x8000, 0x9000);
    await expect(checkBackup(noPt, NAME, device)).rejects.toMatchObject({ code: "not_a_backup" });
    await expect(checkBackup(backup({ bootloader: { chipId: 0 } }), NAME, device)).rejects.toMatchObject({ code: "wrong_chip" });
  });

  it("refuses a backup that does not match its .sha256", async () => {
    const data = backup();
    const err = await checkBackup(data, NAME, device, shaFileText("0".repeat(64), NAME)).catch((e) => e);
    expect(err).toBeInstanceOf(RestoreError);
    expect(err.code).toBe("sha_mismatch");
    await expect(checkBackup(data, NAME, device, "not a hash")).rejects.toMatchObject({ code: "sha_file_invalid" });
  });

  it("reads MAC and hash from names and files", () => {
    expect(macFromBackupName("ATS-MINI-BACKUP-F412FA000001-x.bin")).toBe("f412fa000001");
    expect(macFromBackupName("backup.bin")).toBeNull();
    expect(parseShaFile(`${"AB".repeat(32)}  file.bin\n`)).toBe("ab".repeat(32));
  });
});

describe("restore visibility", () => {
  it("is hidden unless ?restore is in the address while not public", async () => {
    const { RESTORE_PUBLIC, restoreAllowed } = await import("../../src/flasher/support");
    expect(restoreAllowed({ location: { search: "?restore" } })).toBe(true);
    expect(restoreAllowed({ location: { search: "" } })).toBe(RESTORE_PUBLIC);
  });
});
