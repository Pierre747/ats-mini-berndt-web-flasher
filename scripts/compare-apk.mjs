#!/usr/bin/env node
/**
 * Reproducible build check: compares the content of two APKs (for example the official one from GitHub Releases
 * and one you built yourself with `npm run kit && npm run apk`), file by file.
 *
 * The APK signature (APK Signature Scheme v2/v3) sits outside the files and is ignored, like the old-style
 * signature files under META-INF/ if any. Everything else must be byte for byte identical.
 *
 * Usage: node scripts/compare-apk.mjs official.apk mine.apk
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { unzipSync } from "fflate";

const [a, b] = process.argv.slice(2);
if (!a || !b) {
  console.error("Usage: node scripts/compare-apk.mjs official.apk mine.apk");
  process.exit(2);
}

const signatureFile = (name) => /^META-INF\/([^/]+\.(SF|RSA|DSA|EC)|MANIFEST\.MF)$/i.test(name);
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const entries = (file) =>
  new Map(
    Object.entries(unzipSync(new Uint8Array(readFileSync(file))))
      .filter(([name]) => !name.endsWith("/") && !signatureFile(name))
      .map(([name, data]) => [name, sha256(data)]),
  );

const left = entries(a);
const right = entries(b);
const names = [...new Set([...left.keys(), ...right.keys()])].sort();
let differences = 0;
for (const name of names) {
  const x = left.get(name);
  const y = right.get(name);
  if (x === y) continue;
  differences++;
  console.log(`${!x ? `only in ${basename(b)}` : !y ? `only in ${basename(a)}` : "different"}: ${name}`);
}
if (differences) {
  console.log(`\n${differences} difference(s): the two APKs were NOT built from the same source.`);
  process.exit(1);
}
console.log(`Identical content (${names.length} files): ${basename(a)} and ${basename(b)} come from the same source. Only the signature differs.`);
