#!/usr/bin/env node
/**
 * Android app: puts the offline kit (dist-kit/, built by `npm run kit`) into android/ and builds the APK.
 *
 * Same inputs, same APK: the kit is built from the locked dependencies and the catalogued firmware (size and
 * SHA-256 checked), Gradle is a pinned release checked by SHA-256, and the version comes from the Git history
 * (versionCode = number of commits, so it only grows). Anyone can rebuild an official version and compare it
 * with scripts/compare-apk.mjs: only the signature differs.
 *
 * Needs: JDK 17 and the Android SDK (ANDROID_HOME). Signs with Pierre's key only when ATS_KEYSTORE_FILE and
 * its passwords are set (the release workflow, from GitHub secrets); otherwise the APK is unsigned.
 *
 * Output: dist-apk/ats-mini-berndt-flasher.apk and its .sha256 file.
 * Usage: npm run kit && npm run apk
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync } from "fflate";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const APK_NAME = "ats-mini-berndt-flasher.apk";
const KIT = join(root, "dist-kit", "ats-mini-berndt-flasher-offline.html");
const GRADLE_VERSION = "8.11.1";
const GRADLE_SHA256 = "f397b287023acdba1e9f6fc5ea72d22dd63669d59ed4a289a29b1a76eee151c6";
const windows = process.platform === "win32";

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
function fail(msg) {
  console.error(`[apk] ${msg}`);
  process.exit(1);
}

/** The pinned Gradle release, downloaded once into .cache/ and checked by SHA-256. */
async function gradle() {
  const home = join(root, ".cache", `gradle-${GRADLE_VERSION}`);
  const bin = join(home, "bin", windows ? "gradle.bat" : "gradle");
  if (existsSync(bin)) return bin;
  const url = `https://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip`;
  console.log(`[apk] downloading ${url}`);
  const res = await fetch(url);
  if (!res.ok) fail(`${url}: HTTP ${res.status}`);
  const zip = new Uint8Array(await res.arrayBuffer());
  if (sha256(zip) !== GRADLE_SHA256) fail(`Gradle ${GRADLE_VERSION}: unexpected SHA-256`);
  const prefix = `gradle-${GRADLE_VERSION}/`;
  for (const [name, data] of Object.entries(unzipSync(zip))) {
    if (!name.startsWith(prefix) || name.endsWith("/") || name.includes("..")) continue;
    const file = join(home, name.slice(prefix.length));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, data);
  }
  if (!windows) chmodSync(bin, 0o755);
  return bin;
}

function git(...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

async function main() {
  if (!existsSync(KIT)) fail(`missing ${KIT}: run "npm run kit" first`);
  if (git("rev-parse", "--is-shallow-repository") === "true") fail("the Git history is shallow: clone the full history (the version comes from it)");
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const versionCode = Number(git("rev-list", "--count", "HEAD"));
  const versionName = `${pkg.version}-r${versionCode}`;

  const assets = join(root, "android", "app", "src", "main", "assets");
  rmSync(assets, { recursive: true, force: true });
  mkdirSync(assets, { recursive: true });
  copyFileSync(KIT, join(assets, "index.html"));

  const signed = Boolean(process.env.ATS_KEYSTORE_FILE);
  const args = [
    "--no-daemon",
    "--console=plain",
    "-p",
    join(root, "android"),
    `-PatsVersionName=${versionName}`,
    `-PatsVersionCode=${versionCode}`,
    "assembleRelease",
  ];
  const bin = await gradle();
  console.log(`[apk] building ${versionName} (${versionCode}), ${signed ? "signed" : "unsigned"}`);
  execFileSync(windows ? "cmd.exe" : "sh", windows ? ["/c", bin, ...args] : [bin, ...args], { cwd: root, stdio: "inherit" });

  const built = join(root, "android", "app", "build", "outputs", "apk", "release", signed ? "app-release.apk" : "app-release-unsigned.apk");
  if (!existsSync(built)) fail(`no APK at ${built}`);
  const outDir = join(root, "dist-apk");
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir);
  const apk = readFileSync(built);
  writeFileSync(join(outDir, APK_NAME), apk);
  const hash = sha256(apk);
  writeFileSync(join(outDir, `${APK_NAME}.sha256`), `${hash}  ${APK_NAME}\n`);
  console.log(`[apk] dist-apk/${APK_NAME}: ${apk.length} bytes, SHA-256 ${hash}`);
}

await main();
