import { describe, expect, it } from "vitest";
import { catalog, type Catalog } from "../../src/firmware/catalog";
import { sha256Hex } from "../../src/firmware/image";
import { fetchHostedArchive } from "../../src/firmware/load";
import { SITE_URL, embeddedArchive, embeddedId, siteLink } from "../../src/kit";
import { makeMergedImage, makeZip } from "../helpers/synth";

const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));

describe("offline kit", () => {
  it("points site links to the website only in the kit", () => {
    expect(siteLink("./documentation/fr/#offline", false)).toBe("./documentation/fr/#offline");
    expect(siteLink("./documentation/fr/#offline", true)).toBe(`${SITE_URL}documentation/fr/#offline`);
    expect(siteLink("./guestbook/?lang=de", true)).toBe(`${SITE_URL}guestbook/?lang=de`);
  });

  it("reads an embedded archive, and only from a non-executable data block", () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255]);
    document.body.innerHTML = `<script type="application/octet-stream" id="${embeddedId("a/b.zip")}">\n${toB64(bytes)}\n</script>
      <div id="${embeddedId("c.zip")}">${toB64(bytes)}</div>`;
    expect(embeddedArchive("a/b.zip")).toEqual(bytes);
    expect(embeddedArchive("c.zip")).toBeNull();
    expect(embeddedArchive("missing.zip")).toBeNull();
  });

  it("uses the embedded copy without any network, with the same size and SHA-256 checks", async () => {
    const zip = makeZip({ "targetRemoteNoBLE.bin": makeMergedImage() });
    const c: Catalog = JSON.parse(JSON.stringify(catalog));
    c.distribution = "hosted";
    const r = c.variants[0].releases[0];
    r.archive.hostedPath = "2026-11-19/targetTinySA.zip";
    r.archive.size = zip.length;
    r.archive.sha256 = await sha256Hex(zip);
    const noFetch = async () => {
      throw new Error("network used");
    };
    expect(await fetchHostedArchive(c, r, noFetch, () => zip)).toEqual(zip);
    const tampered = zip.slice();
    tampered[tampered.length - 1] ^= 1;
    await expect(fetchHostedArchive(c, r, noFetch, () => tampered)).rejects.toMatchObject({ code: "hash_mismatch" });
  });
});
