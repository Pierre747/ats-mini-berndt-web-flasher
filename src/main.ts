import "./styles/main.css";
import {
  createIcons,
  Bluetooth,
  CircleCheck,
  CircleX,
  CodeXml,
  Download,
  ExternalLink,
  FileArchive,
  HardDriveDownload,
  Info,
  ChevronDown,
  Languages,
  LoaderCircle,
  Radio,
  SunMoon,
  TriangleExclamationPoint,
  Unplug,
  Usb,
  Zap,
  Power,
} from "lucide";
import { catalog, latestRelease, latestValidatedRelease, variantsForHardware, type Variant } from "./firmware/catalog";
import { ArchiveError } from "./firmware/archive";
import { ImageError, sha256Hex } from "./firmware/image";
import { installBlockers, loadFirmwareFile, type LoadedFirmware, type SelectionState } from "./firmware/load";
import { FlashError, FlasherSession, type ProgressEvent } from "./flasher/session";
import { detectSerialSupport } from "./flasher/support";
import { LOCALES, applyTranslations, formatBytes, formatDate, getLang, initialLang, isLang, onLangChange, setLang, t } from "./i18n/i18n";
import { $, h, icon } from "./ui/dom";

const state: SelectionState & { busy: boolean } = {
  hardwareId: null,
  variantId: null,
  firmware: null,
  unknownOverride: false,
  connected: false,
  busy: false,
};
let session: FlasherSession | null = null;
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

/* ---------------- step 1: hardware ---------------- */
function hardwareName(id: string): string {
  return id === "other" ? t("step1.other") : (catalog.hardware.find((x) => x.id === id)?.name ?? id);
}

function renderHardware(): void {
  const list = $("hardware-list");
  list.replaceChildren(
    ...catalog.hardware.map((hw) => {
      const b = h("button", { class: "chip", type: "button", role: "radio", "aria-checked": String(state.hardwareId === hw.id) }, icon(Radio), " ", hardwareName(hw.id));
      b.addEventListener("click", () => {
        state.hardwareId = hw.id;
        const offered = variantsForHardware(catalog, hw.id);
        if (state.variantId && !offered.some((v) => v.id === state.variantId)) state.variantId = null;
        if (!state.variantId && offered.length === 1) state.variantId = offered[0].id;
        renderAll();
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
  wrap.replaceChildren(
    ...catalog.variants.map((v) => {
      const rel = latestRelease(v);
      const hw = state.hardwareId ? catalog.hardware.find((x) => x.id === state.hardwareId) : undefined;
      const offered = hw ? v.id in hw.variants : true;
      const hwStatus = hw?.variants[v.id]?.status;
      const selected = state.variantId === v.id;
      const card = h(
        "article",
        { class: `card${selected ? " selected" : ""}${offered ? "" : " disabled"}`, "aria-label": variantName(v) },
        h(
          "header",
          {},
          h("h3", {}, v.id === "ble" ? icon(Bluetooth) : icon(Radio), variantName(v)),
          h("span", { class: `badge ${v.channel}` }, t(`channel.${v.channel}`)),
        ),
        rel
          ? h(
              "dl",
              {},
              h("dt", {}, t("variant.release")),
              h("dd", {}, rel.label),
              h("dt", {}, t("variant.build_date")),
              h("dd", {}, formatDate(rel.buildDate)),
              h("dt", {}, t("variant.binary_size")),
              h("dd", {}, formatBytes(rel.binary.size)),
              h("dt", {}, t("variant.status")),
              h("dd", {}, t(`status.${rel.status}`)),
              hw && offered ? h("dt", {}, t("variant.on_your_radio")) : null,
              hw && offered ? h("dd", {}, t(`hwstatus.${hwStatus ?? "untested"}`)) : null,
            )
          : null,
        h("div", { class: "small" }, h("strong", {}, t("variant.features")), h("ul", {}, ...v.features.map((f) => h("li", {}, t(`feature.${f}`))))),
        h("div", { class: "small" }, h("strong", {}, t("variant.requirements")), h("ul", {}, ...v.requirements.map((r) => h("li", {}, t(`requirement.${r}`))))),
        v.limitations
          ? h("div", { class: "small" }, h("strong", {}, t("variant.limitations")), h("ul", {}, ...v.limitations.map((r) => h("li", {}, t(`limitation.${r}`)))))
          : null,
        v.channel === "experimental" ? h("p", { class: "callout warn" }, t("variant.ble_warning")) : null,
        !offered && hw ? h("p", { class: "callout danger" }, t("variant.not_offered", { hardware: hardwareName(hw.id) }), v.id === "ble" && hw.id === "ats-mini-v4" ? h("br") : null, v.id === "ble" && hw.id === "ats-mini-v4" ? t("variant.ble_v4_reason") : null) : null,
      );
      const btn = h(
        "button",
        { class: `btn${selected ? " primary" : ""}`, type: "button", disabled: !offered || !state.hardwareId, "aria-pressed": String(selected) },
        state.hardwareId ? t(selected ? "variant.selected" : "variant.select") : t("variant.choose_radio_first"),
      );
      btn.addEventListener("click", () => {
        state.variantId = v.id;
        renderAll();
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

function renderDownloadHint(): void {
  const v = selectedVariant() ?? catalog.variants[0];
  const link = $("download-link") as HTMLAnchorElement;
  link.href = `${catalog.upstream.pageUrl}#${v.upstreamAnchor}`;
  $("expected-file").textContent = t("step3.expected", { archive: v.archiveName, binary: v.binaryName });
}

function errorText(e: unknown): string {
  if (e instanceof ArchiveError) return t(`archive.${e.code}`);
  if (e instanceof ImageError) return t(`image.${e.code}`);
  if (e instanceof FlashError) return e.code === "unknown" ? t("error.unknown", { message: e.message }) : t(`error.${e.code}`);
  return t("error.unknown", { message: e instanceof Error ? e.message : String(e) });
}

async function handleFile(file: File): Promise<void> {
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
    out.replaceChildren(h("ul", { class: "checks" }, checkItem("bad", fileError)));
    return;
  }
  const fw: LoadedFirmware | null = state.firmware;
  if (!fw) {
    out.replaceChildren();
    return;
  }
  const r = fw.report;
  const items: HTMLLIElement[] = [];
  if (fw.fromArchive) items.push(checkItem("ok", t("check.archive")));
  items.push(checkItem("ok", t("check.binary_found", { name: fw.binaryName })));
  items.push(checkItem("ok", t("check.esp_image")));
  items.push(checkItem("ok", t("check.bootloader")));
  items.push(checkItem("ok", t("check.partitions")));
  items.push(checkItem("ok", t("check.app", { usage: new Intl.NumberFormat(LOCALES[getLang()].htmlLang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(r.appPartitionUsage * 100) })));
  items.push(checkItem("ok", t("check.address")));
  const children: Node[] = [];
  if (fw.known) {
    items.push(checkItem("ok", t("check.known", { variant: variantName(fw.known.variant), release: fw.known.release.label })));
    if (state.variantId && fw.known.variant.id !== state.variantId) {
      const sel = selectedVariant();
      items.push(checkItem("bad", t("check.variant_mismatch", { found: variantName(fw.known.variant), selected: sel ? variantName(sel) : "" })));
    }
    if (state.hardwareId && !(fw.known.variant.id in (catalog.hardware.find((x) => x.id === state.hardwareId)?.variants ?? {}))) {
      items.push(checkItem("bad", t("check.variant_not_allowed", { hardware: hardwareName(state.hardwareId) })));
    }
  } else {
    items.push(checkItem("warn", t("check.unknown")));
    const cb = h("input", { type: "checkbox", id: "unknown-override" }) as HTMLInputElement;
    cb.checked = state.unknownOverride;
    cb.addEventListener("change", () => {
      state.unknownOverride = cb.checked;
      renderInstallState();
    });
    children.push(h("label", { class: "check danger" }, cb, h("span", {}, t("check.unknown_override"))));
  }
  if (r.overwritesNvs) items.push(checkItem("warn", t("check.nvs")));
  if (r.untouchedPartitions.length) items.push(checkItem("ok", t("check.files_kept")));
  out.replaceChildren(
    h("ul", { class: "checks" }, ...items),
    ...children,
    h("p", { class: "small muted" }, `${t("check.sha256")} `, h("span", { class: "mono" }, r.sha256)),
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
      { class: "kv" },
      h("div", {}, h("span", {}, t("step4.chip")), d.description),
      h("div", {}, h("span", {}, t("step4.flash")), d.flashSize ?? t("step4.unknown_size")),
      h("div", {}, h("span", {}, t("step4.features")), d.features.join(", ")),
      h("div", {}, h("span", {}, t("step4.mac")), d.mac),
    ),
  );
}

function renderInstallState(): void {
  const blockers = installBlockers(state, catalog);
  const btn = $("install-btn") as HTMLButtonElement;
  btn.disabled = blockers.length > 0 || state.busy;
  $("install-hint").hidden = blockers.length === 0;
  ($("connect-btn") as HTMLButtonElement).disabled = state.busy || !detectSerialSupport().supported;
}

function showError(e: unknown): void {
  const msg = errorText(e);
  log(`ERROR: ${e instanceof Error ? e.message : String(e)}`);
  $("result").replaceChildren(
    h("div", { class: "callout danger" }, h("strong", {}, t("error.title")), h("br"), msg, " ", h("a", { href: "#recovery" }, t("help.recovery.title"))),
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
    log(`Installing ${state.firmware.binaryName} at 0x0 (clean install: ${clean})`);
    const { md5 } = await session.install(state.firmware.report, state.firmware.data, { cleanInstall: clean, onProgress });
    setProgress(t("progress.done", { md5 }), 100);
    await session.reset();
    $("result").replaceChildren(
      h("div", { class: "callout ok" }, icon(CircleCheck), " ", t("progress.done", { md5 }), h("br"), t("progress.restart")),
    );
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

/* ---------------- info tables ---------------- */
function renderInfo(): void {
  const lastDetected = catalog.variants.map((v) => latestRelease(v)).filter(Boolean);
  const lastValidated = catalog.variants.map((v) => latestValidatedRelease(v)).filter(Boolean);
  const describe = (list: typeof lastDetected) => (list.length ? [...new Set(list.map((r) => formatDate(r!.buildDate)))].join(", ") : t("info.none"));
  $("info-summary").replaceChildren(
    h("div", {}, h("span", {}, t("info.latest_detected")), describe(lastDetected)),
    h("div", {}, h("span", {}, t("info.latest_validated")), describe(lastValidated)),
    h("div", {}, h("span", {}, t("info.last_check")), catalog.upstream.lastChecked ? formatDate(catalog.upstream.lastChecked) : t("info.never")),
  );
  const rows = catalog.variants.flatMap((v) =>
    v.releases.map((r) =>
      h(
        "tr",
        {},
        h("td", {}, variantName(v)),
        h("td", {}, r.label, h("br"), h("span", { class: "small muted" }, r.changelog)),
        h("td", {}, formatDate(r.buildDate)),
        h("td", {}, t(`status.${r.status}`)),
        h("td", { class: "mono" }, r.binary.sha256),
      ),
    ),
  );
  $("history-table").replaceChildren(
    h("thead", {}, h("tr", {}, ...["info.col_variant", "info.col_release", "info.col_date", "info.col_status", "info.col_sha"].map((k) => h("th", { scope: "col" }, t(k))))),
    h("tbody", {}, ...rows),
  );
  $("compat-table").replaceChildren(
    h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t("info.col_hardware")), ...catalog.variants.map((v) => h("th", { scope: "col" }, variantName(v))))),
    h(
      "tbody",
      {},
      ...catalog.hardware.map((hw) =>
        h(
          "tr",
          {},
          h("th", { scope: "row" }, hardwareName(hw.id)),
          ...catalog.variants.map((v) => h("td", {}, hw.variants[v.id] ? t(`hwstatus.${hw.variants[v.id].status}`) : t("variant.not_offered", { hardware: hardwareName(hw.id) }))),
        ),
      ),
    ),
  );
}

function renderAll(): void {
  renderSerialStatus();
  renderHardware();
  renderVariants();
  renderDownloadHint();
  renderFileReport();
  renderDevice();
  renderInstallState();
  renderInfo();
}

function init(): void {
  createIcons({ icons: { ExternalLink, CodeXml, Languages, SunMoon, Download, FileArchive, Usb, Unplug, HardDriveDownload, Zap, Info, Power, ChevronDown } });
  initTheme();
  initFileInput();
  $("connect-btn").addEventListener("click", () => void connect());
  $("disconnect-btn").addEventListener("click", () => void disconnect());
  $("install-btn").addEventListener("click", () => void install());
  $("backup-btn").addEventListener("click", () => void backup());
  window.addEventListener("beforeunload", (e) => {
    if (state.busy) e.preventDefault();
  });
  initLang();
  applyTranslations(document);
}

init();
