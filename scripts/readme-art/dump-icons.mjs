// Dumps the Lucide icons used by gen.py into icons.json.
// node scripts/readme-art/dump-icons.mjs > scripts/readme-art/icons.json
const names = ["radio", "bluetooth", "zap", "check", "shield-check", "cloud-download", "usb", "book-open", "heart", "arrow-right",
  "party-popper", "file-check", "sparkles", "cpu", "plug", "book-open-text", "circle-check",
  "mouse-pointer-click", "plane", "smartphone", "fingerprint-pattern", "rotate-ccw-clock", "audio-waveform", "mic", "plus", "minus", "circle-question-mark", "arrow-up-right"];
const out = {};
for (const n of names) {
  const m = await import(new URL(`../../node_modules/lucide/dist/esm/icons/${n}.mjs`, import.meta.url));
  out[n] = m.default;
}
console.log(JSON.stringify(out));
