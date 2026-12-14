import { describe, expect, it } from "vitest";
import { zipSync } from "fflate";
import { catalog, validateCatalog, type Catalog } from "../../src/firmware/catalog";
import {
  addDetectedRelease,
  archiveNameFromUrl,
  findAnchoredArchiveLink,
  inspectArchive,
  retireRelease,
  updateRepackagedArchive,
  zipEntryDate,
} from "../../src/firmware/upstream";
import { makeMergedImage } from "../helpers/synth";

const clone = (): Catalog => JSON.parse(JSON.stringify(catalog));
const PAGE = "http://www.example.de/dvb/page.html";
// Synthetic page: same anchor structure as the author's page, no copy of its content.
const HTML = `<html><body>
<a name="latest"></a><h2>Neu</h2>
<p>Text <a href="other.html">link</a></p>
<a name="download"></a><p>Download <a href="targetNEW.zip">hier</a></p>
<A ID=downloadble></A><p><a href='https://www.dropbox.com/scl/fi/xyz/targetBLEtest.zip?rlkey=abc&amp;dl=0'>BLE</a></p>
</body></html>`;

describe("author's page", () => {
  it("finds the archive link after each anchor, exactly", () => {
    expect(findAnchoredArchiveLink(HTML, PAGE, "download")).toBe("http://www.example.de/dvb/targetNEW.zip");
    expect(findAnchoredArchiveLink(HTML, PAGE, "downloadble")).toBe("https://www.dropbox.com/scl/fi/xyz/targetBLEtest.zip?rlkey=abc&dl=1");
    expect(findAnchoredArchiveLink(HTML, PAGE, "missing")).toBeNull();
    expect(findAnchoredArchiveLink('<a name="download"></a><a href="x.html">no zip</a>', PAGE, "download")).toBeNull();
  });
  it("names the archive from its link", () => {
    expect(archiveNameFromUrl("http://a/dvb/targetTinySA.zip", "f.zip")).toBe("targetTinySA.zip");
    expect(archiveNameFromUrl("https://www.dropbox.com/scl/fi/x/targetBLEtest.zip?dl=1", "f.zip")).toBe("targetBLEtest.zip");
    expect(archiveNameFromUrl("http://a/dl?id=3", "f.zip")).toBe("f.zip");
  });
});

describe("new archives", () => {
  const bin = makeMergedImage({ appSize: 0x5000 });
  const zip = zipSync({ "targetRemoteNoBLE.bin": [bin, { mtime: new Date(2027, 0, 5, 12) }], "SUCCESS.txt": new Uint8Array([111, 107]) });

  it("reads the build date from the ZIP", () => {
    expect(zipEntryDate(zip, "targetRemoteNoBLE.bin")).toBe("2027-01-05");
    expect(zipEntryDate(zip, "nope.bin")).toBeNull();
  });

  it("checks the file like the browser and proposes it as pending validation", async () => {
    const found = await inspectArchive(zip, catalog);
    expect(found.binary.name).toBe("targetRemoteNoBLE.bin");
    expect(found.buildDate).toBe("2027-01-05");
    const c = clone();
    const rel = addDetectedRelease(c, { variantId: "no-ble", url: "http://a/targetNEW.zip", archiveName: "targetNEW.zip", found }, "2027-01-06");
    expect(rel).toMatchObject({ id: "2027-01-05", status: "pending_validation", validatedAt: null, detectedAt: "2027-01-06" });
    expect(rel.archive.hostedPath).toBe("2027-01-05/targetNEW.zip");
    retireRelease(c, "no-ble", "2026-11-19", "2027-01-06");
    expect(validateCatalog(c)).toEqual([]);
    // The other variant is never touched.
    expect(c.variants.find((v) => v.id === "ble")).toEqual(catalog.variants.find((v) => v.id === "ble"));
  });

  it("never uses a build date from the future and never reuses an id", async () => {
    const found = { ...(await inspectArchive(zip, catalog)), buildDate: "2030-01-01" };
    const c = clone();
    const a = addDetectedRelease(c, { variantId: "no-ble", url: "http://a/x.zip", archiveName: "x.zip", found }, "2026-11-19");
    expect(a.id).toBe("2026-11-19-2");
  });

  it("refuses files that are not ESP32-S3 merged images", async () => {
    const bad = zipSync({ "targetRemoteNoBLE.bin": new Uint8Array(70000) });
    await expect(inspectArchive(bad, catalog)).rejects.toThrow();
  });

  it("updates only the archive when the same firmware is re-packaged", () => {
    const c = clone();
    const r = c.variants[0].releases[0];
    const before = { ...r.binary };
    updateRepackagedArchive(r, { archive: { size: 1, sha256: "f".repeat(64) }, binary: { name: "x", size: 2, sha256: "e".repeat(64) }, buildDate: null }, r.archive.url);
    expect(r.archive.sha256).toBe("f".repeat(64));
    expect(r.binary).toEqual(before);
  });
});
