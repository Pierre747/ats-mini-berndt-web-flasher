/**
 * Original, hand-drawn SVG illustrations of the ATS Mini (no third-party photos or trademarks).
 * Built with createElementNS only: no HTML strings, so they also work under the strict CSP.
 * The models are stylised, not exact replicas: they help people pick their radio at a glance.
 */
export type RadioModel = "ats-mini-v1" | "ats-mini-v3" | "ats-mini-v4" | "other";

const NS = "http://www.w3.org/2000/svg";
let uid = 0;

type Attrs = Record<string, string | number>;
function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (SVGElement | string)[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  for (const c of children) el.append(typeof c === "string" ? document.createTextNode(c) : c);
  return el;
}

interface Look {
  body: string;
  edge: string;
  knob: [string, string];
  screen: string;
  freq: string;
  unit: string;
  band: string;
}

const LOOKS: Record<RadioModel, Look> = {
  "ats-mini-v1": { body: "#1d1a24", edge: "#2f2a3b", knob: ["#f4f2f8", "#8f8a9c"], screen: "#0d1a2c", freq: "7.050", unit: "MHz", band: "40M" },
  "ats-mini-v3": { body: "#191720", edge: "#2d2838", knob: ["#ffffff", "#9b97a6"], screen: "#08070e", freq: "105.60", unit: "MHz", band: "VHF" },
  "ats-mini-v4": { body: "#131119", edge: "#2a2536", knob: ["#3a3644", "#0f0d14"], screen: "#06050b", freq: "15545", unit: "kHz", band: "ALL" },
  other: { body: "#15131b", edge: "#2a2536", knob: ["#55506a", "#1c1925"], screen: "#08070e", freq: "?", unit: "", band: "" },
};

/** One stylised ATS Mini. `animated` adds the spectrum, the knob turn and the radio waves (CSS-driven). */
export function radioArt(model: RadioModel, opts: { animated?: boolean; waves?: boolean } = {}): SVGSVGElement {
  const id = `r${++uid}`;
  const L = LOOKS[model];
  const svg = s("svg", {
    viewBox: opts.waves ? "0 -34 260 184" : "0 0 260 150",
    class: `radio-art model-${model}${opts.animated ? " animated" : ""}`,
    "aria-hidden": "true",
    focusable: "false",
  });

  svg.append(
    s(
      "defs",
      {},
      s("linearGradient", { id: `${id}-knob`, x1: 0, y1: 0, x2: 1, y2: 1 }, s("stop", { offset: 0, "stop-color": L.knob[0] }), s("stop", { offset: 1, "stop-color": L.knob[1] })),
      s("linearGradient", { id: `${id}-body`, x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": L.edge }), s("stop", { offset: 0.12, "stop-color": L.body }), s("stop", { offset: 1, "stop-color": L.body })),
      s("linearGradient", { id: `${id}-glow`, x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": "#c4b5fd" }), s("stop", { offset: 1, "stop-color": "#7c3aed" })),
      s("clipPath", { id: `${id}-scr` }, s("rect", { x: 36, y: 46, width: 128, height: 74, rx: 4 })),
    ),
  );

  // Radio waves from the antenna
  if (opts.waves) {
    const g = s("g", { class: "waves", fill: "none", stroke: `url(#${id}-glow)`, "stroke-linecap": "round", "stroke-width": 3 });
    for (let i = 0; i < 3; i++) g.append(s("path", { class: `wave w${i}`, d: `M${30 - i * 12} ${22 - i * 7} Q50 ${2 - i * 12} ${70 + i * 12} ${22 - i * 7}` }));
    svg.append(g);
  }

  // Antenna (SMA connector + stub); the "other" silhouette has a whip
  if (model === "other") {
    svg.append(s("rect", { x: 46, y: 6, width: 4, height: 22, rx: 2, fill: "#4b4560" }));
  } else {
    svg.append(
      s("rect", { x: 42, y: 14, width: 12, height: 14, rx: 2, fill: "#c9a94a" }),
      s("rect", { x: 40, y: 18, width: 16, height: 3, fill: "#e8cf7a" }),
      s("rect", { x: 40, y: 23, width: 16, height: 3, fill: "#e8cf7a" }),
    );
  }

  // Body
  svg.append(
    s("rect", { x: 8, y: 26, width: 244, height: 116, rx: 16, fill: `url(#${id}-body)`, stroke: L.edge, "stroke-width": 2, ...(model === "other" ? { "stroke-dasharray": "6 6" } : {}) }),
  );

  // Model-specific trims (abstract, no brand names)
  if (model === "ats-mini-v3") {
    const g = s("g", { fill: "#c2342f", opacity: 0.9 });
    for (let i = 0; i < 3; i++) g.append(s("path", { d: `M${14 + i * 8} 120 l6 0 l-10 16 l-6 0z` }));
    for (let i = 0; i < 3; i++) g.append(s("path", { d: `M${226 + i * 8} 34 l6 0 l-10 16 l-6 0z` }));
    svg.append(g);
  }
  if (model === "ats-mini-v4") {
    const g = s("g", { fill: "#8d889b" });
    for (let i = 0; i < 3; i++) g.append(s("path", { d: `M${92 + i * 26} 26 h18 l-3 5 h-12z` }));
    svg.append(g);
  }

  // Screen
  svg.append(
    s("rect", { x: 30, y: 40, width: 140, height: 86, rx: 7, fill: "#030207", stroke: "#2a2536" }),
    s("rect", { x: 36, y: 46, width: 128, height: 74, rx: 4, fill: L.screen }),
  );
  const scr = s("g", { "clip-path": `url(#${id}-scr)` });
  if (model === "other") {
    scr.append(s("text", { x: 100, y: 98, "text-anchor": "middle", class: "freq", "font-size": 40, fill: "#a78bfa" }, "?"));
  } else {
    scr.append(
      s("rect", { x: 40, y: 50, width: 22, height: 30, rx: 2, fill: "none", stroke: "#4c4466" }),
      ...[0, 1, 2, 3].map((i) => s("rect", { x: 43, y: 54 + i * 6, width: 14 - (i % 2) * 4, height: 2, fill: "#6b6390" })),
      s("text", { x: 68, y: 60, class: "band", "font-size": 9, fill: "#c4b5fd" }, L.band),
      s("text", { x: 66, y: 84, class: "freq", "font-size": 25, fill: "#f3f0ff" }, L.freq),
      s("text", { x: 140, y: 84, class: "unit", "font-size": 8, fill: "#a49cbf" }, L.unit),
      s("rect", { x: 140, y: 52, width: 18, height: 7, rx: 1.5, fill: "none", stroke: "#4ade80" }),
      s("rect", { x: 142, y: 54, width: 11, height: 3, fill: "#4ade80" }),
    );
    // Spectrum bars (animated in CSS) + tuning scale
    const bars = s("g", { class: "spectrum", fill: `url(#${id}-glow)` });
    for (let i = 0; i < 24; i++) {
      const hgt = 3 + ((i * 7) % 11);
      bars.append(s("rect", { class: `bar b${i % 6}`, x: 40 + i * 5, y: 114 - hgt, width: 3, height: hgt, rx: 1 }));
    }
    scr.append(bars, s("path", { d: "M40 116 H160", stroke: "#4c4466", "stroke-width": 1 }), s("path", { class: "needle", d: "M100 92 l-3 -4 h6z", fill: "#f87171" }));
  }
  svg.append(scr);

  // Knob
  const knob = s(
    "g",
    { class: "knob" },
    s("circle", { cx: 211, cy: 84, r: 29, fill: "#05040a", opacity: 0.6 }),
    s("circle", { cx: 211, cy: 82, r: 26, fill: `url(#${id}-knob)`, stroke: model === "ats-mini-v3" ? "#c2342f" : "#00000055", "stroke-width": model === "ats-mini-v3" ? 3 : 1 }),
    s("circle", { cx: 211, cy: 82, r: 17, fill: "none", stroke: "#ffffff22" }),
    s("rect", { class: "knob-mark", x: 209.5, y: 60, width: 3, height: 10, rx: 1.5, fill: model === "ats-mini-v4" ? "#a78bfa" : "#5b5670" }),
  );
  svg.append(knob);

  return svg;
}
