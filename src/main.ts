import "./styles/main.css";
import "./styles/guestbook.css";
import {
  createIcons,
  type IconNode,
  ArrowUpRight,
  AudioWaveform,
  Fingerprint,
  History,
  Mic,
  Minus,
  MousePointerClick,
  Plus,
  Smartphone,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Bluetooth,
  BookHeart,
  BookOpen,
  Cable,
  Check,
  CircleCheck,
  CircleX,
  CodeXml,
  Cpu,
  Download,
  FileArchive,
  HardDriveDownload,
  HardDriveUpload,
  Languages,
  LifeBuoy,
  CircleQuestionMark,
  LoaderCircle,
  PartyPopper,
  Plane,
  RotateCcw,
  Sparkles,
  Power,
  Radio,
  ShieldCheck,
  SlidersHorizontal,
  SunMoon,
  TriangleExclamationPoint,
  Unplug,
  Usb,
  Zap,
} from "lucide";
import { catalog, releaseToOffer, type Variant } from "./firmware/catalog";
import { ArchiveError } from "./firmware/archive";
import { ImageError, sha256Hex } from "./firmware/image";
import { HostedFetchError, fetchHostedArchive, installBlockers, loadFirmwareFile, type LoadedFirmware, type SelectionState } from "./firmware/load";
import { FlashError, FlasherSession, type ProgressEvent, type RadioPort } from "./flasher/session";
import { UsbCdcSerialPort } from "./flasher/webusb-cdc";
import { NativeUsbSerialPort, toBase64 } from "./flasher/native-usb";
import { detectSerialSupport, restoreAllowed } from "./flasher/support";
import { RestoreError, checkBackup, shaFileText, type BackupCheck } from "./flasher/restore";
import { LOCALES, applyTranslations, formatBytes, formatDate, getLang, t } from "./i18n/i18n";
import { $, h, icon } from "./ui/dom";
import { radioArt } from "./ui/art";
import { celebrate } from "./ui/celebrate";
import { initLang, initTheme } from "./ui/chrome";
import { reportVerifiedInstall, warmUpCounter } from "./ui/counter";
import { BleFilesError } from "./flasher/ble-files";
import { newVersionSince, readLastFlash, rememberFlash } from "./ui/updates";
import { initOffline, offlineState, promptInstall } from "./ui/offline";
import { IS_KIT, siteLink } from "./kit";

const DEFAULT_VARIANT = catalog.variants.find((v) => v.channel === "recommended")?.id ?? null;
const state: SelectionState & { busy: boolean } = {
  // The author's recommended build (without Bluetooth) is preselected. His firmware runs on every ATS Mini,
  // so the flasher does not ask which radio you own: the chip itself is checked when you connect.
  variantId: DEFAULT_VARIANT,
  firmware: null,
  unknownOverride: false,
  connected: false,
  busy: false,
};
let session: FlasherSession | null = null;
/** True once an install has been written, verified and the radio reset: step 4 then shows only the success screen. */
let finished = false;
let fileError: string | null = null;

/* ---------------- logging ---------------- */
const logEl = () => $("log");
function log(line: string): void {
  const el = logEl();
  el.textContent += `${line}\n`;
  el.scrollTop = el.scrollHeight;
}
const terminal = {
  clean: () => (logEl().textContent = ""),
  writeLine: (s: string) => log(s),
  write: (s: string) => (logEl().textContent += s),
};

/* ---------------- Web Serial status ---------------- */
function renderSerialStatus(): void {
  const s = detectSerialSupport();
  const pill = $("serial-status");
  pill.replaceChildren(icon(s.supported ? CircleCheck : CircleX), t(`serial.${s.reason}`));
  pill.className = `pill ${s.supported ? "ok" : "bad"}`;
  $("serial-help").hidden = s.supported;
}

/* ---------------- wizard navigation ---------------- */
// Panels keep their historical ids (2 = firmware, 3 = file, 4 = install); there is no radio step any more.
const STEPS = [2, 3, 4] as const;
type Step = (typeof STEPS)[number];
let step: Step = 2;
const STEP_ICONS = [Cpu, FileArchive, Zap];

function fileReady(): boolean {
  return installBlockers(state, catalog).every((b) => b === "not_connected");
}
function canReach(s: Step): boolean {
  if (s === 2) return true;
  if (s === 3) return Boolean(state.variantId);
  return restoreMode || fileReady();
}
/**
 * "Restore a backup" from the first screen: straight to the connect step, where only the restore is offered
 * (no firmware is chosen). Leaving step 4 ends this mode.
 */
let restoreMode = false;
function goTo(s: Step, focus = true): void {
  if (s !== 4 && restoreMode) restoreMode = false;
  if (!canReach(s) || state.busy) return;
  if (s !== 4) resetFinished();
  step = s;
  renderAll();
  if (s === 3) autoFetchIfHosted();
  if (focus) $(`s${s}`).focus({ preventScroll: true });
}

function renderStepper(): void {
  $("stepper").replaceChildren(
    ...STEPS.map((s, i) => {
      const done = !restoreMode && (s < step || (s === 4 && finished));
      const b = h(
        "button",
        { type: "button", class: "step-dot", disabled: !canReach(s) || state.busy, "aria-current": s === step ? "step" : undefined },
        h("span", { class: "dot" }, done ? icon(Check) : icon(STEP_ICONS[i])),
        h("span", { class: "label" }, t(`stepper.${s}`)),
      );
      b.addEventListener("click", () => goTo(s));
      return h("li", { class: `${s === step ? "current" : ""}${done ? " done" : ""}` }, b);
    }),
  );
  for (const s of STEPS) $(`panel-${s}`).hidden = s !== step;
  document.body.classList.toggle("started", step > 2);
  $("back-btn").hidden = step === 2;
  ($("back-btn") as HTMLButtonElement).disabled = state.busy;
  ($("to-step-4") as HTMLButtonElement).disabled = !canReach(4);
}

/* ---------------- "new version since your last flash" ---------------- */
// Read from this browser's localStorage only (see ui/updates.ts): no cookie, nothing is sent.
function pendingUpdate() {
  return newVersionSince(catalog, readLastFlash());
}

function renderUpdatePill(): void {
  const upd = pendingUpdate();
  const pill = $("update-pill") as HTMLButtonElement;
  pill.hidden = !upd;
  if (!upd) return;
  pill.replaceChildren(h("span", { class: "spark", "aria-hidden": "true" }), t("update.pill"));
  pill.title = t("update.title", { variant: variantName(upd.variant), date: formatDate(upd.release.buildDate) });
  pill.disabled = state.busy;
}

/* ---------------- saving a file (backup) ---------------- */
type FilesBridge = { begin(name: string): string; append(b64: string): string; finish(): string };
/** A download in a browser; in the Android app (no downloads in a WebView), the app writes it to Downloads. */
function saveFile(name: string, data: Uint8Array): void {
  const files = (window as unknown as { AtsFiles?: FilesBridge }).AtsFiles;
  if (files) {
    const check = (r: string) => {
      if (r) throw new Error(r);
    };
    check(files.begin(name));
    for (let i = 0; i < data.length; i += 1 << 20) check(files.append(toBase64(data.subarray(i, i + (1 << 20)))));
    check(files.finish());
    return;
  }
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/octet-stream" }));
  const a = h("a", { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/* ---------------- offline mode (ui/offline.ts) ---------------- */
function renderOffline(): void {
  const o = offlineState();
  // A third, secondary option under the firmware cards while the app can be installed; once installed, a quiet badge.
  $("offline-offer").hidden = !o.installable;
  const reload = $("reload-pill") as HTMLButtonElement;
  reload.hidden = !o.updateReady;
  if (o.updateReady) {
    reload.replaceChildren(icon(RotateCcw), t("offline.update_ready"));
    reload.title = t("offline.update_ready_title");
    reload.disabled = state.busy; // never reload in the middle of an install
  }
  const pill = $("offline-pill") as HTMLAnchorElement;
  pill.hidden = !o.ready || o.installable;
  if (pill.hidden) return;
  pill.replaceChildren(icon(Plane), t("offline.ready"));
  pill.title = t("offline.ready_title");
  pill.href = docsUrl("offline");
}

/* ---------------- step 2: variants ---------------- */
function variantName(v: Variant): string {
  return t(`variant.${v.id}.name`);
}

/** Two builds, one switch: the recommended build on the left, the experimental one on the right; each side keeps its badge. */
function renderVariants(): void {
  const [left, right] = catalog.variants;
  const current = selectedVariant() ?? left;
  const other = current === left ? right : left;
  const side = (v: Variant) => {
    const on = v === current;
    const isNew = pendingUpdate()?.variant.id === v.id;
    const b = h(
      "button",
      { class: `vside${on ? " on" : ""}`, type: "button", role: "radio", "aria-checked": String(on), "data-variant": v.id },
      h("span", { class: "vname" }, v.id === "ble" ? icon(Bluetooth) : icon(Radio), variantName(v)),
      h("span", { class: "vbadges" }, h("span", { class: `badge ${v.channel}` }, t(`channel.${v.channel}`)), isNew ? h("span", { class: "badge new" }, t("update.new")) : null),
    );
    b.addEventListener("click", () => pickVariant(v.id));
    return b;
  };
  const track = h("button", { class: `vtrack${current === right ? " right" : ""}`, type: "button", tabindex: "-1", "aria-hidden": "true" }, h("span", { class: "knob" }));
  track.addEventListener("click", () => pickVariant(other.id));
  $("variant-cards").replaceChildren(side(left), track, side(right));

  const has = (v: Variant, f: string) => v.features.includes(f);
  const gains = current.features.filter((f) => !has(other, f));
  const losses = other.features.filter((f) => !has(current, f));
  const common = current.features.filter((f) => has(other, f)).map((f) => t(`feature.${f}`));
  const list = new Intl.ListFormat(LOCALES[getLang()].htmlLang, { type: "conjunction" }).format(common);
  const rel = releaseToOffer(current);
  const next = h("button", { id: "variant-next", class: "btn primary big", type: "button" }, t("nav.next"), icon(ArrowRight));
  next.addEventListener("click", () => {
    state.variantId = current.id;
    goTo(3);
  });
  const details = [
    h(
      "ul",
      { class: "vdiff" },
      ...gains.map((f) => h("li", { class: "plus" }, icon(Plus), t(`feature.${f}`))),
      ...losses.map((f) => h("li", { class: "minus" }, icon(Minus), h("span", { class: "sr-only" }, t("variant.without")), t(`feature.${f}`))),
    ),
    common.length ? h("p", { class: "vcommon" }, t("variant.common", { list })) : null,
    current.id === "ble" ? h("a", { class: "read-first", href: docsUrl("ble-setup"), target: "_blank", rel: "noopener" }, icon(BookOpen), t("variant.read_first")) : null,
    next,
    h("p", { class: "vmeta" }, rel ? `${rel.label} · ${formatDate(rel.buildDate)} · ` : "", t(`variant.${current.id}.tested`)),
  ].filter((n) => n !== null);
  $("variant-details").replaceChildren(...details);
}

function pickVariant(id: string): void {
  if (state.variantId === id) return;
  state.variantId = id;
  renderAll();
  $("variant-cards").querySelector<HTMLElement>(`[data-variant="${id}"]`)?.focus();
}

/* ---------------- strengths ribbon ---------------- */
const STRENGTHS: [string, IconNode][] = [
  ["every_radio", Radio],
  ["clicks", MousePointerClick],
  ["private", ShieldCheck],
  ["offline", Plane],
  ["android", Smartphone],
  ["verified", Fingerprint],
  ["backup", History],
  ["ble_auto", Bluetooth],
  ["decoders", AudioWaveform],
  ["i2s", Mic],
];

/** The strengths scroll slowly in a loop: the list is shown twice so the loop has no seam; the copy is hidden from screen readers. */
let strengthsLang: string | null = null;
function renderStrengths(): void {
  // Built once per language, so the loop is not restarted by every other change on the page.
  if (strengthsLang === getLang()) return;
  strengthsLang = getLang();
  const list = (copy: boolean) =>
    h(
      "ul",
      { class: "ribbon-list", ...(copy ? { "aria-hidden": "true" } : {}) },
      ...STRENGTHS.map(([k, ic]) => h("li", { class: "rchip" }, h("span", { class: "ri" }, icon(ic)), h("b", {}, t(`strengths.${k}`)), h("span", { class: "rs" }, t(`strengths.${k}_sub`)))),
    );
  $("strengths").replaceChildren(h("div", { class: "ribbon-track" }, list(false), list(true)));
}

/* ---------------- step 3: firmware file ---------------- */
function selectedVariant(): Variant | undefined {
  return catalog.variants.find((v) => v.id === state.variantId);
}

function hostedMode(): boolean {
  return catalog.distribution === "hosted";
}
let showOwnFile = false;
let fetchedFor: string | null = null;

/** Hosted mode: the firmware of the chosen variant is fetched and checked automatically on step 3. */
function autoFetchIfHosted(): void {
  const v = selectedVariant();
  const rel = v && releaseToOffer(v);
  if (!hostedMode() || !v || !rel?.archive.hostedPath) return;
  const key = `${v.id}/${rel.id}`;
  if (fetchedFor === key && (state.firmware || fileError)) return;
  fetchedFor = key;
  void fetchHosted();
}

function renderDownloadHint(): void {
  const hosted0 = hostedMode();
  $("manual-file").hidden = hosted0 && !showOwnFile;
  $("hosted-hint").hidden = !hosted0;
  $("own-file-btn").hidden = !hosted0 || showOwnFile;
  $("s3").textContent = t(hosted0 ? "step3.title_hosted" : "step3.title");
  const v = selectedVariant() ?? catalog.variants[0];
  const rel = releaseToOffer(v);
  const hosted = catalog.distribution === "hosted" && Boolean(rel?.archive.hostedPath);
  const link = $("download-link") as HTMLAnchorElement;
  link.hidden = hosted || !rel;
  $("fetch-btn").hidden = !hosted;
  if (rel) {
    // The author's official file: a plain link, opened by the browser itself (no fetch, no proxy).
    link.href = rel.archive.url;
    $("download-label").textContent = t("step3.download", { archive: rel.archive.name });
    $("download-meta").textContent = `${variantName(v)} · ${rel.label} · ${formatBytes(rel.archive.size)}`;
  }
  $("download-hint").textContent = !hosted && rel?.archive.url.startsWith("http:") ? t("step3.http_hint") : "";
  ($("page-link") as HTMLAnchorElement).href = `${catalog.upstream.pageUrl}#${v.upstreamAnchor}`;
  $("expected-file").textContent = t("step3.expected", { archive: v.archiveName, binary: v.binaryName });
}

/** Architecture A only (author's permission): fetch our own verified copy, then run the usual checks. */
async function fetchHosted(): Promise<void> {
  const v = selectedVariant();
  const rel = v && releaseToOffer(v);
  if (!rel) return;
  const btn = $("fetch-btn") as HTMLButtonElement;
  btn.disabled = true;
  $("file-report").replaceChildren(h("p", { class: "muted" }, icon(LoaderCircle), " ", t("step3.fetching")));
  try {
    const bytes = await fetchHostedArchive(catalog, rel);
    await handleFile(new File([bytes as BlobPart], rel.archive.name, { type: "application/zip" }));
  } catch (e) {
    fileError = e instanceof HostedFetchError ? t(`hosted.${e.code}`) : errorText(e);
    state.firmware = null;
    renderAll();
  } finally {
    btn.disabled = false;
  }
}

function errorText(e: unknown): string {
  if (e instanceof ArchiveError) return t(`archive.${e.code}`);
  if (e instanceof ImageError) return t(`image.${e.code}`);
  if (e instanceof RestoreError) return t(`restore.${e.code}`);
  if (e instanceof FlashError) return e.code === "unknown" ? t("error.unknown", { message: e.message }) : t(`error.${e.code}`);
  return t("error.unknown", { message: e instanceof Error ? e.message : String(e) });
}

async function handleFile(file: File): Promise<void> {
  resetFinished();
  state.firmware = null;
  state.unknownOverride = false;
  fileError = null;
  $("file-report").replaceChildren(h("p", { class: "muted" }, icon(LoaderCircle), " ", t("step3.checking")));
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const fw = await loadFirmwareFile(bytes, file.name, catalog);
    state.firmware = fw;
    log(`Loaded ${fw.binaryName}: ${fw.report.size} bytes, SHA-256 ${fw.report.sha256}`);
  } catch (e) {
    fileError = errorText(e);
    log(`File rejected: ${(e as Error).message}`);
  }
  renderAll();
}

function checkItem(kind: "ok" | "bad" | "warn", text: string): HTMLLIElement {
  return h("li", { class: kind }, icon(kind === "ok" ? CircleCheck : kind === "bad" ? CircleX : TriangleExclamationPoint), h("span", {}, text));
}

function renderFileReport(): void {
  const out = $("file-report");
  if (fileError) {
    out.replaceChildren(h("div", { class: "verdict bad" }, icon(CircleX), h("div", {}, h("strong", {}, t("check.failed")), h("span", {}, fileError))));
    return;
  }
  const fw: LoadedFirmware | null = state.firmware;
  if (!fw) {
    out.replaceChildren();
    return;
  }
  const r = fw.report;
  const passed: HTMLLIElement[] = [];
  const issues: HTMLLIElement[] = [];
  if (fw.fromArchive) passed.push(checkItem("ok", t("check.archive")));
  passed.push(checkItem("ok", t("check.binary_found", { name: fw.binaryName })));
  passed.push(checkItem("ok", t("check.esp_image")));
  passed.push(checkItem("ok", t("check.bootloader")));
  passed.push(checkItem("ok", t("check.partitions")));
  passed.push(checkItem("ok", t("check.app", { usage: new Intl.NumberFormat(LOCALES[getLang()].htmlLang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(r.appPartitionUsage * 100) })));
  passed.push(checkItem("ok", t("check.address")));
  const extra: Node[] = [];
  if (fw.known) {
    passed.push(checkItem("ok", t("check.known", { variant: variantName(fw.known.variant), release: fw.known.release.label })));
    if (state.variantId && fw.known.variant.id !== state.variantId) {
      const sel = selectedVariant();
      issues.push(checkItem("bad", t("check.variant_mismatch", { found: variantName(fw.known.variant), selected: sel ? variantName(sel) : "" })));
    }
  } else {
    issues.push(checkItem("warn", t("check.unknown")));
    const cb = h("input", { type: "checkbox", id: "unknown-override" }) as HTMLInputElement;
    cb.checked = state.unknownOverride;
    cb.addEventListener("change", () => {
      state.unknownOverride = cb.checked;
      renderAll();
    });
    extra.push(h("label", { class: "check danger" }, cb, h("span", {}, t("check.unknown_override"))));
  }
  if (r.overwritesNvs) issues.push(checkItem("warn", t("check.nvs")));
  if (r.untouchedPartitions.length) passed.push(checkItem("ok", t("check.files_kept")));

  const blocking = issues.some((i) => i.classList.contains("bad"));
  const verdict = h(
    "div",
    { class: `verdict ${blocking ? "bad" : fw.known ? "ok" : "warn"}` },
    icon(blocking ? CircleX : fw.known ? CircleCheck : TriangleExclamationPoint),
    h(
      "div",
      {},
      h("strong", {}, t(blocking ? "check.failed" : fw.known ? "check.ok_title" : "check.unknown_title")),
      h("span", {}, fw.known ? `${variantName(fw.known.variant)} · ${fw.known.release.label}` : fw.binaryName),
    ),
  );
  out.replaceChildren(
    verdict,
    ...(issues.length ? [h("ul", { class: "checks" }, ...issues)] : []),
    ...extra,
    h(
      "details",
      { class: "check-details" },
      h("summary", {}, t("check.details", { count: String(passed.length) })),
      h("ul", { class: "checks" }, ...passed),
      h("p", { class: "small muted" }, `${t("check.sha256")} `, h("span", { class: "mono" }, r.sha256)),
    ),
  );
}

/* ---------------- step 4: connect / install ---------------- */
function renderDevice(): void {
  const out = $("device-info");
  $("connect-btn").hidden = Boolean(session);
  $("disconnect-btn").hidden = !session;
  ($("backup-btn") as HTMLButtonElement).disabled = !session || state.busy;
  ($("restore-btn") as HTMLButtonElement).disabled = !session || state.busy;
  if (!session) {
    out.replaceChildren();
    return;
  }
  const d = session.device;
  out.replaceChildren(
    h(
      "div",
      { class: "device" },
      icon(Cpu),
      h("div", {}, h("strong", {}, d.description), h("span", { class: "small muted" }, `${t("step4.flash")} ${d.flashSize ?? t("step4.unknown_size")} · ${d.mac}`)),
    ),
  );
}

/** The three "plug, power on, connect" cards follow progress: power on is highlighted until connected, then the port step. */
function renderRitual(): void {
  const active = state.connected ? "port" : "power";
  for (const li of document.querySelectorAll<HTMLLIElement>(".ritual li")) {
    const r = li.dataset.r;
    li.classList.toggle("active", r === active);
    li.classList.toggle("done", state.connected && r !== "port");
  }
  $("panel-4").classList.toggle("finished", finished);
}

function resetFinished(): void {
  if (!finished) return;
  finished = false;
  $("result").replaceChildren();
}

/** "Flash another radio": back to the very start, as on a fresh visit (port released, every choice cleared). */
let backupDone = false;

/** The discreet "back up first?" line: once connected, before the first install, until a backup is made. */
function renderBackupNudge(): void {
  $("backup-nudge").hidden = !session || state.busy || finished || backupDone || restoreMode;
}

/* ---------------- restore (hidden behind ?restore until tested on hardware) ---------------- */

function restoreProgress(p: ProgressEvent): void {
  const pct = p.total ? Math.min(100, Math.floor((p.done / p.total) * 100)) : 0;
  // Once the last block is sent, the chip still checks the whole flash (twice): say so instead of a frozen 100 %.
  if (p.phase === "writing" && p.done < p.total) setProgress(t("restore.writing", { pct }), pct);
  else setProgress(t("restore.verifying"), null);
}

/** Explicit confirmation for a restore: the whole flash is rewritten. */
function confirmRestore(fileName: string, c: BackupCheck): Promise<boolean> {
  const dlg = $("restore-dialog") as HTMLDialogElement;
  $("restore-summary").textContent = `${fileName} · ${formatBytes(c.size)} · SHA-256 ${c.sha256.slice(0, 12)}…`;
  $("restore-target").textContent = t("confirm.target", { chip: session!.device.description, flash: session!.device.flashSize ?? "?" });
  $("restore-sha-ok").hidden = c.shaFileMatches !== true;
  $("restore-sha-none").hidden = c.shaFileMatches !== null;
  $("restore-other-radio").hidden = c.sameRadio !== false;
  $("restore-unknown-radio").hidden = c.sameRadio !== null;
  const ack = $("ack-restore") as HTMLInputElement;
  const ackOther = $("ack-restore-other") as HTMLInputElement;
  const go = $("restore-go") as HTMLButtonElement;
  ack.checked = false;
  ackOther.checked = false;
  const update = () => {
    go.disabled = !ack.checked || (c.sameRadio === false && !ackOther.checked);
  };
  update();
  ack.onchange = update;
  ackOther.onchange = update;
  dlg.returnValue = "";
  dlg.showModal();
  return new Promise((resolve) => {
    dlg.addEventListener("close", () => resolve(dlg.returnValue === "go" && !go.disabled), { once: true });
  });
}

async function restoreFrom(files: File[]): Promise<void> {
  if (!session || state.busy) return;
  $("result").replaceChildren();
  const bin = files.find((f) => !/\.sha256$/i.test(f.name));
  const shaFile = files.find((f) => /\.sha256$/i.test(f.name));
  if (!bin) {
    $("result").replaceChildren(h("p", { class: "callout warn" }, t("restore.no_bin")));
    return;
  }
  let data: Uint8Array;
  let check: BackupCheck;
  try {
    data = new Uint8Array(await bin.arrayBuffer());
    check = await checkBackup(data, bin.name, session.device, shaFile ? await shaFile.text() : undefined);
    log(`Restore file ${bin.name}: ${check.size} bytes, SHA-256 ${check.sha256}, same radio: ${check.sameRadio}, .sha256: ${check.shaFileMatches}`);
  } catch (e) {
    log(`Restore file refused: ${(e as Error).message}`);
    $("result").replaceChildren(h("p", { class: "callout danger" }, t("restore.refused", { reason: errorText(e) })));
    return;
  }
  if (!(await confirmRestore(bin.name, check))) {
    log("Restore cancelled by the user.");
    return;
  }
  state.busy = true;
  renderAll();
  try {
    log(`Restoring ${bin.name} at 0x0 (whole flash)`);
    const { md5 } = await session.restore(data, check.md5, restoreProgress);
    hideProgress();
    await session.reset();
    log(`Restore verified: MD5 ${md5}`);
    finished = true;
    const home = h("button", { type: "button", class: "btn ghost small-btn again" }, icon(RotateCcw), t("restore.home"));
    home.addEventListener("click", () => void startOver());
    $("result").replaceChildren(
      h(
        "div",
        { class: "success" },
        h("div", { class: "success-badge" }, icon(CircleCheck)),
        h("h3", {}, t("restore.done_title")),
        h("p", {}, t("progress.restart")),
        h("p", { class: "small muted mono" }, t("restore.done", { md5 })),
        home,
      ),
    );
  } catch (e) {
    showError(e);
  } finally {
    state.busy = false;
    renderAll();
  }
}

async function startOver(): Promise<void> {
  if (state.busy) return;
  restoreMode = false;
  const closing = session;
  session = null;
  state.connected = false;
  await closing?.close().catch(() => undefined);
  state.variantId = DEFAULT_VARIANT;
  state.firmware = null;
  state.unknownOverride = false;
  fileError = null;
  showOwnFile = false;
  fetchedFor = null;
  finished = false;
  ($("file-input") as HTMLInputElement).value = "";
  ($("clean-install") as HTMLInputElement).checked = false;
  $("file-report").replaceChildren();
  $("result").replaceChildren();
  hideProgress();
  step = 2;
  renderAll();
  window.scrollTo?.({ top: 0, behavior: "smooth" });
  $("s2").focus({ preventScroll: true });
}

function renderInstallState(): void {
  const blockers = installBlockers(state, catalog);
  const btn = $("install-btn") as HTMLButtonElement;
  btn.disabled = blockers.length > 0 || state.busy;
  $("install-hint").hidden = blockers.length === 0 || state.busy || restoreMode;
  // Restore mode (entered from the first screen): the restore replaces Install, nothing else is offered.
  $("install-row").hidden = restoreMode;
  $("restore-row").hidden = !restoreMode;
  ($("restore-main-btn") as HTMLButtonElement).disabled = !session || state.busy;
  $("restore-mode-hint").hidden = !restoreMode || Boolean(session);
  $("s4").textContent = t(restoreMode ? "restore.panel_title" : "step4.title");
  $("restore-entry").hidden = !restoreAllowed(window);
  ($("connect-btn") as HTMLButtonElement).disabled = state.busy || !detectSerialSupport().supported;
}

type BleFilesOutcome = { ok: true } | { ok: false; reason: string };

/**
 * After a verified install of the Bluetooth build: add the empty files `ble` and `noserial` the build needs
 * to the radio's drive (validated on a V4, 2026-12-15). Never fails the install itself: if the drive cannot be
 * changed safely, nothing is written and the success screen shows the manual procedure.
 */
async function prepareBleFiles(s: FlasherSession): Promise<BleFilesOutcome> {
  setProgress(t("progress.ble_files"), null);
  try {
    const plan = await s.prepareBleFiles();
    log(`USB drive: created [${plan.created.join(", ")}], already present [${plan.present.join(", ")}]`);
    return { ok: true };
  } catch (e) {
    log(`USB drive: ble/noserial not created: ${e instanceof Error ? e.message : String(e)}`);
    const reason = e instanceof BleFilesError ? t(`blefiles.${e.code}`) : e instanceof FlashError && e.code === "verify_failed" ? t("blefiles.failed") : errorText(e);
    return { ok: false, reason };
  }
}

function docsUrl(anchor = ""): string {
  return siteLink(`./documentation/${getLang() === "fr" ? "fr/" : ""}${anchor ? `#${anchor}` : ""}`);
}

function showError(e: unknown): void {
  const msg = errorText(e);
  log(`ERROR: ${e instanceof Error ? e.message : String(e)}`);
  $("result").replaceChildren(
    h("div", { class: "callout danger" }, h("strong", {}, t("error.title")), h("br"), msg, " ", h("a", { href: docsUrl("troubleshooting") }, t("error.help"))),
  );
}

async function connect(): Promise<void> {
  $("result").replaceChildren();
  let port: RadioPort;
  try {
    const link = detectSerialSupport().link;
    port =
      link === "native" ? await NativeUsbSerialPort.request() : link === "usb" ? await UsbCdcSerialPort.request() : await navigator.serial.requestPort();
  } catch {
    $("result").replaceChildren(h("p", { class: "callout warn" }, t("error.cancelled_port")));
    return;
  }
  state.busy = true;
  renderInstallState();
  setProgress(t("progress.connecting"), null);
  try {
    session = await FlasherSession.connect(port, terminal);
    backupDone = false;
    state.connected = true;
    log(`Connected: ${session.device.description}, flash ${session.device.flashSize ?? "unknown"}`);
    hideProgress();
  } catch (e) {
    hideProgress();
    session = null;
    state.connected = false;
    showError(e);
  } finally {
    state.busy = false;
    renderAll();
  }
}

async function disconnect(): Promise<void> {
  await session?.close();
  session = null;
  state.connected = false;
  renderAll();
}

function setProgress(text: string, pct: number | null): void {
  $("progress").hidden = false;
  $("progress-text").textContent = text;
  const bar = $("progress").querySelector<HTMLElement>(".bar")!;
  const pb = $("progress").querySelector<HTMLElement>(".progress")!;
  if (pct === null) {
    bar.style.width = "100%";
    bar.style.opacity = "0.35";
    pb.removeAttribute("aria-valuenow");
  } else {
    bar.style.opacity = "1";
    bar.style.width = `${pct}%`;
    pb.setAttribute("aria-valuenow", String(Math.round(pct)));
  }
}
function hideProgress(): void {
  $("progress").hidden = true;
}

function onProgress(p: ProgressEvent): void {
  const pct = p.total ? Math.min(100, Math.floor((p.done / p.total) * 100)) : 0;
  if (p.phase === "erasing") setProgress(t("progress.erasing"), null);
  else if (p.phase === "writing" && p.done < p.total) setProgress(t("progress.writing", { pct }), pct);
  else if (p.phase === "writing") setProgress(t("progress.verifying"), null);
  else if (p.phase === "verifying") setProgress(t("progress.verifying"), null);
  else setProgress(t("progress.reading", { pct }), pct);
}

/** Explicit confirmation. Resolves true only if the user ticked every acknowledgement and pressed Install now. */
function confirmInstall(clean: boolean): Promise<boolean> {
  const dlg = $("confirm-dialog") as HTMLDialogElement;
  const fw = state.firmware!;
  const variant = fw.known?.variant ?? selectedVariant();
  $("confirm-summary").textContent = t("confirm.summary", {
    variant: variant ? variantName(variant) : fw.binaryName,
    release: fw.known?.release.label ?? fw.report.sha256.slice(0, 12),
    size: formatBytes(fw.report.size),
  });
  $("confirm-target").textContent = t("confirm.target", { chip: session!.device.description, flash: session!.device.flashSize ?? "?" });
  $("confirm-clean").hidden = !clean;
  // Only for a catalogued Bluetooth build: an unknown (older or newer) file may not use these files.
  $("confirm-ble-files").hidden = fw.known?.variant.id !== "ble";
  const ackSettings = $("ack-settings") as HTMLInputElement;
  const ackClean = $("ack-clean") as HTMLInputElement;
  const go = $("confirm-go") as HTMLButtonElement;
  ackSettings.checked = false;
  ackClean.checked = false;
  const update = () => (go.disabled = !ackSettings.checked || (clean && !ackClean.checked));
  update();
  ackSettings.onchange = update;
  ackClean.onchange = update;
  dlg.returnValue = "";
  dlg.showModal();
  return new Promise((resolve) => {
    dlg.addEventListener("close", () => resolve(dlg.returnValue === "go" && !go.disabled), { once: true });
  });
}

async function install(): Promise<void> {
  if (!session || !state.firmware || installBlockers(state, catalog).length) return;
  const clean = ($("clean-install") as HTMLInputElement).checked;
  $("result").replaceChildren();
  try {
    session.assertCompatible(state.firmware.report);
  } catch (e) {
    showError(e);
    return;
  }
  if (!(await confirmInstall(clean))) {
    log("Installation cancelled by the user.");
    return;
  }
  state.busy = true;
  renderInstallState();
  try {
    const installedVariant = (state.firmware.known?.variant ?? selectedVariant())?.id;
    log(`Installing ${state.firmware.binaryName} at 0x0 (clean install: ${clean})`);
    if (!IS_KIT) warmUpCounter(); // the offline kit sends nothing
    const { md5 } = await session.install(state.firmware.report, state.firmware.data, { cleanInstall: clean, onProgress });
    hideProgress();
    // ble/noserial are only added for a catalogued Bluetooth build. For an unknown file (an older build the
    // user prefers, or a newer one), the success screen shows the manual step instead of writing anything.
    const bleFiles: BleFilesOutcome | null =
      installedVariant !== "ble" ? null : state.firmware.known ? await prepareBleFiles(session) : { ok: false, reason: t("blefiles.unknown_file") };
    hideProgress();
    await session.reset();
    const imageSha = state.firmware.report.sha256;
    finished = true;
    rememberFlash(state.firmware.known);
    const counter = h("p", { class: "flash-count", hidden: true });
    const again = h("button", { type: "button", class: "btn ghost small-btn again" }, icon(RotateCcw), t("done.again"));
    again.addEventListener("click", () => void startOver());
    $("result").replaceChildren(
      h(
        "div",
        { class: "success" },
        h("div", { class: "success-badge" }, icon(PartyPopper)),
        h("h3", {}, t("progress.done_title")),
        h("p", {}, t("progress.restart")),
        h("p", { class: "small muted mono" }, t("progress.done", { md5 })),
        installedVariant === "ble" ? bleFilesCard(bleFiles) : null,
        h(
          "p",
          { class: "done-links" },
          installedVariant === "ble"
            ? h("a", { class: "read-first", href: docsUrl("ble-setup"), target: "_blank", rel: "noopener" }, icon(Bluetooth), t("done.ble"))
            : null,
          h("a", { class: "subtle-link", href: docsUrl("hardware-mods"), target: "_blank", rel: "noopener" }, t("done.wiring")),
        ),
        counter,
        h(
          "div",
          { class: "love" },
          h("a", { class: "btn", href: guestbookUrl(true) }, icon(BookHeart), t("done.love")),
          h("p", {}, t("done.love_note")),
        ),
        again,
      ),
    );
    renderRitual(); // hide the steps first, so the confetti starts from where the badge really is
    celebrate($("result").querySelector(".success-badge"));
    if (!IS_KIT) void reportVerifiedInstall(imageSha, fetch, undefined, (reason) => {
      log(`Install counter unavailable: ${reason}`);
      console.warn(`Install counter unavailable: ${reason}`); // the log is hidden on the success screen
    }).then((total) => {
      if (total === null) return;
      log(`Install counter: ${total}`);
      counter.replaceChildren(icon(Sparkles), h("span", {}, t("done.count", { n: total.toLocaleString(getLang()) })));
      counter.hidden = false;
    });
    await disconnect();
  } catch (e) {
    showError(e);
  } finally {
    state.busy = false;
    renderAll();
  }
}

/** Success screen, Bluetooth build: the files the build needs, created for you or to create by hand. */
function bleFilesCard(outcome: BleFilesOutcome | null): HTMLElement {
  if (outcome?.ok) return h("p", { class: "ble-files ok" }, icon(CircleCheck), h("span", {}, t("done.ble_files_done")));
  return h(
    "div",
    { class: "ble-files" },
    h("strong", {}, icon(Bluetooth), t("done.ble_files_title")),
    h("p", {}, t("done.ble_files_text")),
    outcome ? h("p", { class: "small muted" }, t("done.ble_files_refused", { reason: outcome.reason })) : null,
    h("a", { href: docsUrl("ble-files"), target: "_blank", rel: "noopener" }, t("done.ble_files_how")),
  );
}

async function backup(): Promise<void> {
  if (!session) return;
  state.busy = true;
  renderAll();
  try {
    const data = await session.backup(onProgress);
    const sha = await sha256Hex(data);
    const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
    const name = `ats-mini-backup-${session.device.mac.replace(/:/g, "")}-${stamp}.bin`;
    saveFile(name, data);
    // The hash next to the backup, in the `sha256sum` format, so that a restore (web or command line) can check it.
    saveFile(`${name}.sha256`, new TextEncoder().encode(shaFileText(sha, name)));
    backupDone = true;
    log(`Backup ${name}: ${data.length} bytes, SHA-256 ${sha}`);
    $("result").replaceChildren(h("div", { class: "callout ok" }, t("backup.done", { name, size: formatBytes(data.length), sha })));
    hideProgress();
  } catch (e) {
    showError(e);
  } finally {
    state.busy = false;
    renderAll();
  }
}

function initFileInput(): void {
  const input = $("file-input") as HTMLInputElement;
  const zone = $("dropzone");
  input.addEventListener("change", () => input.files?.[0] && handleFile(input.files[0]));
  zone.addEventListener("dragover", (e) => {
    e.preventDefault();
    zone.classList.add("over");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("over"));
  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    zone.classList.remove("over");
    const f = e.dataTransfer?.files?.[0];
    if (f) void handleFile(f);
  });
  zone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      input.click();
    }
  });
}

function renderLinks(): void {
  for (const id of ["docs-link", "help-link"]) ($(id) as HTMLAnchorElement).href = docsUrl();
  ($("why-ble-link") as HTMLAnchorElement).href = docsUrl("why-ble");
  for (const id of ["guestbook-link", "footer-guestbook"]) ($(id) as HTMLAnchorElement).href = guestbookUrl();
}

/** The guestbook page, in the current language; `write` opens its form straight away. */
function guestbookUrl(write = false): string {
  return siteLink(`./guestbook/?lang=${getLang()}${write ? "#write" : ""}`);
}

function renderAll(): void {
  if (!canReach(step)) step = ([4, 3, 2] as Step[]).find((s) => s < step && canReach(s)) ?? 2;
  renderSerialStatus();
  renderUpdatePill();
  renderOffline();
  renderStepper();
  renderStrengths();
  renderVariants();
  renderDownloadHint();
  renderFileReport();
  renderDevice();
  renderInstallState();
  renderRitual();
  renderBackupNudge();
  renderLinks();
}

function init(): void {
  createIcons({ icons: { BookHeart, BookOpen, CodeXml, Languages, SunMoon, Download, FileArchive, Usb, Unplug, HardDriveDownload, HardDriveUpload, Zap, Power, Cable, ShieldCheck, SlidersHorizontal, ArrowLeft, ArrowRight, ArrowDown, LifeBuoy, CircleQuestionMark, Plane, ArrowUpRight } });
  $("hero-art").append(radioArt("ats-mini-v4", { animated: true, waves: true }));
  initTheme();
  initFileInput();
  $("connect-btn").addEventListener("click", () => void connect());
  $("disconnect-btn").addEventListener("click", () => void disconnect());
  $("install-btn").addEventListener("click", () => void install());
  $("backup-btn").addEventListener("click", () => void backup());
  $("backup-nudge-btn").addEventListener("click", () => void backup());
  $("restore-block").hidden = !restoreAllowed(window);
  const restoreInput = $("restore-input") as HTMLInputElement;
  $("restore-btn").addEventListener("click", () => restoreInput.click());
  restoreInput.addEventListener("change", () => {
    const files = [...(restoreInput.files ?? [])];
    restoreInput.value = "";
    if (files.length) void restoreFrom(files);
  });
  $("back-btn").addEventListener("click", () => goTo((restoreMode || step <= 2 ? 2 : step - 1) as Step));
  $("restore-entry").addEventListener("click", (e) => {
    e.preventDefault();
    if (state.busy) return;
    restoreMode = true;
    goTo(4);
  });
  $("restore-main-btn").addEventListener("click", () => ($("restore-input") as HTMLInputElement).click());
  $("to-step-4").addEventListener("click", () => goTo(4));
  $("fetch-btn").addEventListener("click", () => void fetchHosted());
  $("app-install").addEventListener("click", () => void promptInstall(renderOffline));
  $("reload-pill").addEventListener("click", () => {
    if (!state.busy) location.reload();
  });
  $("update-pill").addEventListener("click", () => {
    const upd = pendingUpdate();
    if (!upd || state.busy) return;
    state.variantId = upd.variant.id;
    goTo(3);
  });
  $("own-file-btn").addEventListener("click", () => {
    showOwnFile = true;
    renderAll();
  });
  window.addEventListener("beforeunload", (e) => {
    if (state.busy) e.preventDefault();
  });
  initLang(() => renderAll());
  applyTranslations(document);
  initOffline(renderOffline);
}

init();
