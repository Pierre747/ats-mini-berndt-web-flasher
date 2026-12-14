import "./styles/main.css";
import {
  createIcons,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bluetooth,
  BookOpen,
  Cable,
  Check,
  CircleCheck,
  CircleHelp,
  CircleX,
  CodeXml,
  Cpu,
  Download,
  FileArchive,
  HardDriveDownload,
  Languages,
  LifeBuoy,
  LoaderCircle,
  Lock,
  PartyPopper,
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
import { catalog, latestRelease, releaseToOffer, variantsForHardware, type Variant } from "./firmware/catalog";
import { ArchiveError } from "./firmware/archive";
import { ImageError, sha256Hex } from "./firmware/image";
import { HostedFetchError, fetchHostedArchive, installBlockers, loadFirmwareFile, type LoadedFirmware, type SelectionState } from "./firmware/load";
import { FlashError, FlasherSession, type ProgressEvent } from "./flasher/session";
import { detectSerialSupport } from "./flasher/support";
import { LOCALES, applyTranslations, formatBytes, formatDate, getLang, initialLang, isLang, onLangChange, setLang, t } from "./i18n/i18n";
import { $, h, icon } from "./ui/dom";
import { radioArt, type RadioModel } from "./ui/art";
import { celebrate } from "./ui/celebrate";
import { reportVerifiedInstall } from "./ui/counter";

const state: SelectionState & { busy: boolean } = {
  hardwareId: null,
  variantId: null,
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

/* ---------------- theme ---------------- */
function initTheme(): void {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem("ats-flasher.theme");
  } catch {
    /* storage unavailable */
  }
  document.documentElement.dataset.theme = saved === "light" ? "light" : "dark"; // dark by default
  $("theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ats-flasher.theme", next);
    } catch {
      /* ignore */
    }
  });
}

/* ---------------- language ---------------- */
function initLang(): void {
  const select = $("lang-select") as HTMLSelectElement;
  for (const [code, l] of Object.entries(LOCALES)) select.append(h("option", { value: code }, l.label));
  const lang = initialLang();
  select.value = lang;
  select.addEventListener("change", () => isLang(select.value) && setLang(select.value));
  onLangChange(() => renderAll());
  setLang(lang, false);
}

/* ---------------- Web Serial status ---------------- */
function renderSerialStatus(): void {
  const s = detectSerialSupport();
  const pill = $("serial-status");
  pill.replaceChildren(icon(s.supported ? CircleCheck : CircleX), t(`serial.${s.reason}`));
  pill.className = `pill ${s.supported ? "ok" : "bad"}`;
  $("serial-help").hidden = s.supported;
}

/* ---------------- wizard navigation ---------------- */
const STEPS = [1, 2, 3, 4] as const;
type Step = (typeof STEPS)[number];
let step: Step = 1;
const STEP_ICONS = [Radio, Cpu, FileArchive, Zap];

function fileReady(): boolean {
  return installBlockers(state, catalog).every((b) => b === "not_connected");
}
function canReach(s: Step): boolean {
  if (s === 1) return true;
  if (s === 2) return Boolean(state.hardwareId);
  if (s === 3) return Boolean(state.hardwareId && state.variantId);
  return fileReady();
}
function goTo(s: Step, focus = true): void {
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
      const done = s < step || (s === 4 && finished);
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
  document.body.classList.toggle("started", step > 1);
  $("back-btn").hidden = step === 1;
  ($("back-btn") as HTMLButtonElement).disabled = state.busy;
  ($("to-step-4") as HTMLButtonElement).disabled = !canReach(4);
}

/* ---------------- step 1: hardware ---------------- */
function hardwareName(id: string): string {
  return id === "other" ? t("step1.other") : (catalog.hardware.find((x) => x.id === id)?.name ?? id);
}

function renderHardware(): void {
  const list = $("hardware-list");
  list.replaceChildren(
    ...catalog.hardware.map((hw) => {
      const checked = state.hardwareId === hw.id;
      const b = h(
        "button",
        { class: `tile chip${checked ? " selected" : ""}`, type: "button", role: "radio", "aria-checked": String(checked) },
        radioArt(hw.id as RadioModel),
        h("span", { class: "tile-name" }, hardwareName(hw.id)),
      );
      b.addEventListener("click", () => {
        state.hardwareId = hw.id;
        const offered = variantsForHardware(catalog, hw.id);
        if (state.variantId && !offered.some((v) => v.id === state.variantId)) state.variantId = null;
        // Default everywhere: the author's recommended build (without Bluetooth). BLE stays an opt-in choice on V1/V3.
        if (!state.variantId) state.variantId = (offered.find((v) => v.channel === "recommended") ?? offered[0])?.id ?? null;
        goTo(2);
      });
      return b;
    }),
  );
  $("hardware-note").textContent = state.hardwareId === "other" ? t("step1.other_note") : "";
}

/* ---------------- step 2: variants ---------------- */
function variantName(v: Variant): string {
  return t(`variant.${v.id}.name`);
}

function renderVariants(): void {
  const wrap = $("variant-cards");
  const hw = state.hardwareId ? catalog.hardware.find((x) => x.id === state.hardwareId) : undefined;
  wrap.replaceChildren(
    ...catalog.variants.map((v) => {
      const rel = latestRelease(v);
      const offered = hw ? v.id in hw.variants : true;
      const hwStatus = hw?.variants[v.id]?.status;
      const selected = state.variantId === v.id;
      const card = h(
        "article",
        { class: `card${selected ? " selected" : ""}${offered ? "" : " disabled"}`, "aria-label": variantName(v) },
        h("div", { class: "card-icon" }, v.id === "ble" ? icon(Bluetooth) : icon(Radio)),
        h("header", {}, h("h3", {}, variantName(v)), h("span", { class: `badge ${v.channel}` }, t(`channel.${v.channel}`))),
        rel ? h("p", { class: "release" }, rel.label, " · ", formatDate(rel.buildDate)) : null,
        v.id === "ble" && offered
          ? h("a", { class: "read-first", href: docsUrl("ble-setup"), target: "_blank", rel: "noopener" }, icon(BookOpen), t("variant.read_first"))
          : null,
        h("ul", { class: "feature-pills" }, ...v.features.map((f) => h("li", {}, t(`feature.${f}`)))),
        hw && offered ? h("p", { class: `hw-status ${hwStatus ?? "untested"}` }, icon(hwStatus === "validated" || hwStatus === "author-tested" ? BadgeCheck : CircleHelp), t(`hwstatus.${hwStatus ?? "untested"}`)) : null,
        v.channel === "experimental" && offered ? h("p", { class: "note warn" }, icon(TriangleExclamationPoint), t("variant.ble_short")) : null,
        !offered && hw
          ? h(
              "p",
              { class: "note danger" },
              icon(Lock),
              h("span", {}, t("variant.not_offered", { hardware: hardwareName(hw.id) }), v.id === "ble" && hw.id === "ats-mini-v4" ? ` ${t("variant.ble_v4_reason")}` : ""),
            )
          : null,
      );
      const btn = h(
        "button",
        { class: `btn${selected ? " primary" : ""}`, type: "button", disabled: !offered || !state.hardwareId, "aria-pressed": String(selected) },
        state.hardwareId ? t(selected ? "nav.next" : "variant.select") : t("variant.choose_radio_first"),
        selected && state.hardwareId ? icon(ArrowRight) : null,
      );
      btn.addEventListener("click", () => {
        state.variantId = v.id;
        goTo(3);
      });
      card.append(btn);
      return card;
    }),
  );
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
    if (state.hardwareId && !(fw.known.variant.id in (catalog.hardware.find((x) => x.id === state.hardwareId)?.variants ?? {}))) {
      issues.push(checkItem("bad", t("check.variant_not_allowed", { hardware: hardwareName(state.hardwareId) })));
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

function renderInstallState(): void {
  const blockers = installBlockers(state, catalog);
  const btn = $("install-btn") as HTMLButtonElement;
  btn.disabled = blockers.length > 0 || state.busy;
  $("install-hint").hidden = blockers.length === 0 || state.busy;
  ($("connect-btn") as HTMLButtonElement).disabled = state.busy || !detectSerialSupport().supported;
}

function docsUrl(anchor = ""): string {
  return `./documentation/${getLang() === "fr" ? "fr/" : ""}${anchor ? `#${anchor}` : ""}`;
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
  let port: SerialPort;
  try {
    port = await navigator.serial.requestPort();
  } catch {
    $("result").replaceChildren(h("p", { class: "callout warn" }, t("error.cancelled_port")));
    return;
  }
  state.busy = true;
  renderInstallState();
  setProgress(t("progress.connecting"), null);
  try {
    session = await FlasherSession.connect(port, terminal);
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
  else if (p.phase === "writing") setProgress(t("progress.writing", { pct }), pct);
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
    const { md5 } = await session.install(state.firmware.report, state.firmware.data, { cleanInstall: clean, onProgress });
    hideProgress();
    await session.reset();
    const imageSha = state.firmware.report.sha256;
    finished = true;
    const counter = h("p", { class: "flash-count", hidden: true });
    const again = h("button", { type: "button", class: "btn ghost small-btn again" }, icon(RotateCcw), t("done.again"));
    again.addEventListener("click", () => {
      resetFinished();
      renderAll();
      $("s4").focus({ preventScroll: true });
    });
    $("result").replaceChildren(
      h(
        "div",
        { class: "success" },
        h("div", { class: "success-badge" }, icon(PartyPopper)),
        h("h3", {}, t("progress.done_title")),
        h("p", {}, t("progress.restart")),
        h("p", { class: "small muted mono" }, t("progress.done", { md5 })),
        h(
          "p",
          { class: "done-links" },
          installedVariant === "ble"
            ? h("a", { class: "read-first", href: docsUrl("ble-setup"), target: "_blank", rel: "noopener" }, icon(Bluetooth), t("done.ble"))
            : null,
          h("a", { class: "subtle-link", href: docsUrl("hardware-mods"), target: "_blank", rel: "noopener" }, t("done.wiring")),
        ),
        counter,
        again,
      ),
    );
    celebrate($("result").querySelector(".success-badge"));
    void reportVerifiedInstall(imageSha).then((total) => {
      if (total === null) return;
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

async function backup(): Promise<void> {
  if (!session) return;
  state.busy = true;
  renderAll();
  try {
    const data = await session.backup(onProgress);
    const sha = await sha256Hex(data);
    const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
    const name = `ats-mini-backup-${session.device.mac.replace(/:/g, "")}-${stamp}.bin`;
    const url = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/octet-stream" }));
    const a = h("a", { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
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
  ($("other-radios-link") as HTMLAnchorElement).href = docsUrl("other-radios");
}

function renderAll(): void {
  if (!canReach(step)) step = ([4, 3, 2, 1] as Step[]).find((s) => s < step && canReach(s)) ?? 1;
  renderSerialStatus();
  renderStepper();
  renderHardware();
  renderVariants();
  renderDownloadHint();
  renderFileReport();
  renderDevice();
  renderInstallState();
  renderRitual();
  renderLinks();
}

function init(): void {
  createIcons({ icons: { BookOpen, CodeXml, Languages, SunMoon, Download, FileArchive, Usb, Unplug, HardDriveDownload, Zap, Power, Cable, ShieldCheck, SlidersHorizontal, ArrowLeft, ArrowRight, ArrowDown, LifeBuoy } });
  $("hero-art").append(radioArt("ats-mini-v4", { animated: true, waves: true }));
  initTheme();
  initFileInput();
  $("connect-btn").addEventListener("click", () => void connect());
  $("disconnect-btn").addEventListener("click", () => void disconnect());
  $("install-btn").addEventListener("click", () => void install());
  $("backup-btn").addEventListener("click", () => void backup());
  $("back-btn").addEventListener("click", () => goTo((step > 1 ? step - 1 : 1) as Step));
  $("to-step-4").addEventListener("click", () => goTo(4));
  $("fetch-btn").addEventListener("click", () => void fetchHosted());
  $("own-file-btn").addEventListener("click", () => {
    showOwnFile = true;
    renderAll();
  });
  window.addEventListener("beforeunload", (e) => {
    if (state.busy) e.preventDefault();
  });
  initLang();
  applyTranslations(document);
}

init();
