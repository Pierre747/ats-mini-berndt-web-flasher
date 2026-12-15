"""Generate the animated SVGs of the README (CTA button, 3 step scenes, docs/guestbook buttons).

Text is converted to outlines (Inter / JetBrains Mono) so it renders identically everywhere,
animations are pure CSS inside the SVG (GitHub shows SVG through <img>: no script, CSS works).
Usage (from the repository root):
    python3 -m venv /tmp/readme-art && /tmp/readme-art/bin/pip install fonttools uharfbuzz
    /tmp/readme-art/bin/python scripts/readme-art/gen.py docs/assets/readme
Needs the Inter and JetBrains Mono fonts installed (paths in FONT_FILES).
Icons come from Lucide (ISC), dumped by dump-icons.mjs into icons.json.
Texts live in STR below: keep them in line with src/locales/*.json.
"""
import json, math, random, sys
from pathlib import Path
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
HERE = Path(__file__).parent
ICONS = json.loads((HERE / "icons.json").read_text())
ICONS["zap"] = [["path", {"d": "M13 2 3 14h9l-1 8 10-12h-9l1-8z"}]]

FONT_FILES = {
    "regular": "/usr/share/fonts/opentype/inter/Inter-Regular.otf",
    "medium": "/usr/share/fonts/opentype/inter/Inter-Medium.otf",
    "semibold": "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf",
    "bold": "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
    "extrabold": "/usr/share/fonts/opentype/inter/InterDisplay-ExtraBold.otf",
    "displaybold": "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf",
    "mono": "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Medium.ttf",
    "monobold": "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf",
}


def num(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


class Font:
    def __init__(self, path):
        self.tt = TTFont(path)
        self.gs = self.tt.getGlyphSet()
        self.upem = self.tt["head"].unitsPerEm
        blob = hb.Blob.from_file_path(path)
        self.hbfont = hb.Font(hb.Face(blob))
        self.order = self.tt.getGlyphOrder()

    def shape(self, text):
        buf = hb.Buffer()
        buf.add_str(text)
        buf.guess_segment_properties()
        hb.shape(self.hbfont, buf, {"kern": True, "liga": True, "calt": True})
        return buf.glyph_infos, buf.glyph_positions

    def width(self, text, size):
        _, pos = self.shape(text)
        return sum(p.x_advance for p in pos) * size / self.upem

    def path(self, text, x, y, size, anchor="start", tracking=0.0):
        infos, pos = self.shape(text)
        s = size / self.upem
        total = sum(p.x_advance for p in pos) * s + tracking * max(0, len(pos) - 1)
        if anchor == "middle":
            x -= total / 2
        elif anchor == "end":
            x -= total
        pen = SVGPathPen(self.gs, ntos=num)
        cx = 0.0
        for info, p in zip(infos, pos):
            name = self.order[info.codepoint]
            gx = x + (cx + p.x_offset) * s
            gy = y - p.y_offset * s
            self.gs[name].draw(TransformPen(pen, (s, 0, 0, -s, gx, gy)))
            cx += p.x_advance + tracking / s
        return pen.getCommands(), total


FONTS = {k: Font(v) for k, v in FONT_FILES.items()}


def T(text, x, y, size, weight="regular", fill="#000", anchor="start", cls="", extra="", tracking=0.0):
    d, _ = FONTS[weight].path(text, x, y, size, anchor, tracking)
    c = f' class="{cls}"' if cls else ""
    return f'<path{c} d="{d}" fill="{fill}"{extra}/>'


def W(text, size, weight="regular"):
    return FONTS[weight].width(text, size)


def icon(name, x, y, size, stroke, width=2, cls="", fill="none"):
    s = size / 24
    parts = []
    for tag, attrs in ICONS[name]:
        a = " ".join(f'{k}="{v}"' for k, v in attrs.items() if k != "key")
        parts.append(f"<{tag} {a}/>")
    g = (f'<g transform="translate({num(x)} {num(y)}) scale({num(s)})" fill="{fill}" stroke="{stroke}" '
         f'stroke-width="{num(width)}" stroke-linecap="round" stroke-linejoin="round">{"".join(parts)}</g>')
    return f'<g class="{cls}">{g}</g>' if cls else g


THEMES = {
    "dark": dict(
        bg="#0e0b17", card="#13101f", card2="#1b1630", border="#2a2245", text="#ece9f6", muted="#a49cbf",
        accent="#a78bfa", accent2="#8b5cf6", ink="#0b0814", ok="#4ade80", warn="#fbbf24", chip="#1b1630",
        btn="#1b1630", cursor="#ffffff", cursor_edge="#0b0814", aur1="#8b5cf6", aur2="#ec4899", aur3="#6366f1",
        aur_op="0.22", g1="#a78bfa", g2="#8b5cf6", okbg="#4ade801f", track="#2a2245",
    ),
    "light": dict(
        bg="#faf9fe", card="#ffffff", card2="#f5f2ff", border="#ddd6f3", text="#17122b", muted="#5d5579",
        accent="#6d28d9", accent2="#5b21b6", ink="#ffffff", ok="#15803d", warn="#a16207", chip="#f2effb",
        btn="#f2effb", cursor="#17122b", cursor_edge="#ffffff", aur1="#8b5cf6", aur2="#ec4899", aur3="#6366f1",
        aur_op="0.12", g1="#7c3aed", g2="#6d28d9", okbg="#15803d14", track="#e7e1f8",
    ),
}

STR = {
    "en": dict(
        s_fw="Firmware", s_file="File", s_install="Install",
        noble="Without Bluetooth", ble="With Bluetooth", rec="Recommended", exp="Experimental",
        noble_t="Every ATS Mini · validated on V4", ble_t="Author-tested on V1/V3",
        choose="Choose", cont="Continue",
        why="Bluetooth: what is it for?", sstv="SSTV · I2S mod", wefax="WeFAX · I2S mod", spec="Audio spectrum · I2S mod", btr="Bluetooth remote",
        rib=["Every ATS Mini", "3 clicks", "Zero cookies", "Works offline", "Android too", "Verified", "Backup", "Bluetooth set up", "Berndt's decoders", "I2S microphone"],
        fw_title="Your firmware", fw_sub="Without Bluetooth · November 2026",
        fetching="Downloading and checking…",
        c1="Archive opened safely", c2="Merged ESP32-S3 image", c3="SHA-256 matches the catalogue", c4="Will be written at 0x0 only",
        verified="File verified",
        p1="Plug in a USB data cable", p2="Switch the radio ON", p3="Connect and pick its port",
        writing="Writing the firmware…", verifying="Verifying the written data (MD5)…",
        done="Done!", restart="Switch the radio off and on again. Enjoy!",
        cta="Flash my ATS Mini", cta_sub="Free · in your browser · about 2 minutes",
        docs="Questions? Read the docs", docs_sub="Backup, troubleshooting, FAQ",
        gb="Say thanks to Berndt", gb_sub="Leave a word in the guestbook",
    ),
    "fr": dict(
        s_fw="Firmware", s_file="Fichier", s_install="Installation",
        noble="Sans Bluetooth", ble="Avec Bluetooth", rec="Recommandée", exp="Expérimentale",
        noble_t="Tous les ATS Mini · validé sur V4", ble_t="Testé par l'auteur sur V1/V3",
        choose="Choisir", cont="Continuer",
        why="Le Bluetooth, pour quels usages ?", sstv="SSTV · mod I2S", wefax="WeFAX · mod I2S", spec="Spectre audio · mod I2S", btr="Contrôle Bluetooth",
        rib=["Toutes les ATS Mini", "3 clics", "Zéro cookie", "Hors ligne", "Android aussi", "Vérifié", "Sauvegarde", "Bluetooth configuré", "Décodeurs de Berndt", "Micro I2S"],
        fw_title="Votre firmware", fw_sub="Sans Bluetooth · novembre 2026",
        fetching="Téléchargement et vérification…",
        c1="Archive ouverte en toute sécurité", c2="Image ESP32-S3 fusionnée", c3="SHA-256 conforme au catalogue", c4="Sera écrit en 0x0 uniquement",
        verified="Fichier vérifié",
        p1="Branchez un câble USB de données", p2="Allumez la radio", p3="Connectez-vous et choisissez son port",
        writing="Écriture du firmware…", verifying="Vérification des données écrites (MD5)…",
        done="C'est fait !", restart="Éteignez puis rallumez la radio. Bonne écoute !",
        cta="Flasher mon ATS Mini", cta_sub="Gratuit · dans le navigateur · 2 minutes environ",
        docs="Une question ? La documentation", docs_sub="Sauvegarde, dépannage, FAQ",
        gb="Dites merci à Berndt", gb_sub="Un petit mot dans le livre d'or",
    ),
}

BASE_CSS = """
.fb{transform-box:fill-box;transform-origin:center}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
"""


def svg_doc(w, h, body, css, title, defs=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{title}">'
            f"<title>{title}</title><defs>{defs}</defs><style>{BASE_CSS}{css}</style>{body}</svg>\n")


def frame(w, h, t, uid):
    """Card background with a slowly drifting aurora."""
    defs = (
        f'<clipPath id="{uid}c"><rect x="1" y="1" width="{w-2}" height="{h-2}" rx="26"/></clipPath>'
        f'<radialGradient id="{uid}a1"><stop offset="0" stop-color="{t["aur1"]}" stop-opacity="{t["aur_op"]}"/><stop offset="1" stop-color="{t["aur1"]}" stop-opacity="0"/></radialGradient>'
        f'<radialGradient id="{uid}a2"><stop offset="0" stop-color="{t["aur2"]}" stop-opacity="{float(t["aur_op"])*0.6:.2f}"/><stop offset="1" stop-color="{t["aur2"]}" stop-opacity="0"/></radialGradient>'
        f'<radialGradient id="{uid}a3"><stop offset="0" stop-color="{t["aur3"]}" stop-opacity="{float(t["aur_op"])*0.7:.2f}"/><stop offset="1" stop-color="{t["aur3"]}" stop-opacity="0"/></radialGradient>'
    )
    css = """
.aur1{animation:aur1 14s ease-in-out infinite alternate}
.aur2{animation:aur2 17s ease-in-out infinite alternate}
@keyframes aur1{to{transform:translate(90px,40px) scale(1.15)}}
@keyframes aur2{to{transform:translate(-80px,-30px) scale(1.1)}}
"""
    body = (
        f'<rect x="1" y="1" width="{w-2}" height="{h-2}" rx="26" fill="{t["card"]}"/>'
        f'<g clip-path="url(#{uid}c)">'
        f'<ellipse class="aur1 fb" cx="{w*0.2}" cy="{h*0.15}" rx="{w*0.35}" ry="{h*0.6}" fill="url(#{uid}a1)"/>'
        f'<ellipse class="aur2 fb" cx="{w*0.85}" cy="{h*0.1}" rx="{w*0.3}" ry="{h*0.5}" fill="url(#{uid}a2)"/>'
        f'<ellipse class="aur1 fb" cx="{w*0.6}" cy="{h*0.95}" rx="{w*0.3}" ry="{h*0.45}" fill="url(#{uid}a3)"/>'
        f"</g>"
        f'<rect x="1" y="1" width="{w-2}" height="{h-2}" rx="26" fill="none" stroke="{t["border"]}" stroke-width="1.5"/>'
    )
    return defs, css, body


def stepper(t, s, active, uid, done_at=None, D=9):
    """Three dots like the flasher. `done_at` (percent) animates the current step to done + line fill."""
    xs = [250, 450, 650]
    y = 46
    labels = [s["s_fw"], s["s_file"], s["s_install"]]
    icons = ["cpu", "file-check", "zap"]
    out = []
    css = ""
    # lines
    for i in range(2):
        x1, x2 = xs[i] + 22, xs[i + 1] - 22
        out.append(f'<path d="M{x1} {y}H{x2}" stroke="{t["border"]}" stroke-width="3" stroke-linecap="round"/>')
        if i < active:
            out.append(f'<path d="M{x1} {y}H{x2}" stroke="{t["accent"]}" stroke-width="3" stroke-linecap="round"/>')
        elif i == active and done_at is not None:
            out.append(f'<path class="stl" d="M{x1} {y}H{x2}" stroke="{t["accent"]}" stroke-width="3" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/>')
            a = done_at
            css += (f".stl{{animation:stl {D}s infinite}}@keyframes stl{{0%,{a}%{{stroke-dashoffset:1}}{a+8}%,94%{{stroke-dashoffset:0}}100%{{stroke-dashoffset:1}}}}")
    for i, x in enumerate(xs):
        if i < active:  # done
            out.append(f'<circle cx="{x}" cy="{y}" r="20" fill="{t["card2"]}" stroke="{t["accent"]}" stroke-width="2.5"/>')
            out.append(icon("check", x - 10, y - 10, 20, t["accent"], 2.6))
            col = t["muted"]
        elif i == active:
            out.append(f'<circle cx="{x}" cy="{y}" r="27" fill="{t["accent"]}" opacity="0.18"/>')
            out.append(f'<circle cx="{x}" cy="{y}" r="20" fill="url(#{uid}btn)"/>')
            out.append(icon(icons[i], x - 10, y - 10, 20, t["ink"], 2.2))
            if done_at is not None:
                out.append(f'<g class="stdone" opacity="0"><circle cx="{x}" cy="{y}" r="20" fill="{t["card2"]}" stroke="{t["accent"]}" stroke-width="2.5"/>{icon("check", x - 10, y - 10, 20, t["accent"], 2.6)}</g>')
                a = done_at
                css += f".stdone{{animation:stdone {D}s infinite}}@keyframes stdone{{0%,{a}%{{opacity:0}}{a+3}%,94%{{opacity:1}}100%{{opacity:0}}}}"
            col = t["text"]
        else:
            out.append(f'<circle cx="{x}" cy="{y}" r="20" fill="{t["card2"]}" stroke="{t["border"]}" stroke-width="2"/>')
            out.append(icon(icons[i], x - 10, y - 10, 20, t["muted"], 2))
            col = t["muted"]
            if done_at is not None and i == active + 1:
                out.append(f'<g class="stnext" opacity="0"><circle cx="{x}" cy="{y}" r="27" fill="{t["accent"]}" opacity="0.18"/><circle cx="{x}" cy="{y}" r="20" fill="url(#{uid}btn)"/>{icon(icons[i], x - 10, y - 10, 20, t["ink"], 2.2)}</g>')
                a = done_at + 8
                css += f".stnext{{animation:stnext {D}s infinite}}@keyframes stnext{{0%,{a}%{{opacity:0}}{a+3}%,94%{{opacity:1}}100%{{opacity:0}}}}"
        out.append(T(labels[i], x, y + 44, 14, "semibold" if i == active else "medium", col, "middle"))
    return "".join(out), css


def btn_grad(uid, t):
    return (f'<linearGradient id="{uid}btn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{t["g1"]}"/>'
            f'<stop offset="1" stop-color="{t["g2"]}"/></linearGradient>')


def cursor_shape(t):
    # classic arrow pointer, drawn at origin (tip at 0,0)
    return (f'<path d="M0 0 L0 22 L5.6 16.8 L9.4 25.4 L13 23.8 L9.2 15.4 L16.6 15.2 Z" fill="{t["cursor"]}" '
            f'stroke="{t["cursor_edge"]}" stroke-width="1.6" stroke-linejoin="round"/>')


def kf_path(name, pts, D, extra=""):
    """pts: list of (pct, x, y[, scale]) -> transform keyframes."""
    frames = []
    for p in pts:
        pct, x, y = p[0], p[1], p[2]
        sc = p[3] if len(p) > 3 else 1
        frames.append(f"{pct}%{{transform:translate({x}px,{y}px) scale({sc})}}")
    return f".{name}{{animation:{name} {D}s infinite cubic-bezier(.45,.05,.25,1)}}@keyframes {name}{{{''.join(frames)}}}{extra}"


def chip_row(t, x, y, labels, size=13):
    out, cx = [], x
    for lab in labels:
        w = W(lab, size, "medium") + 22
        out.append(f'<rect x="{cx}" y="{y}" width="{num(w)}" height="28" rx="14" fill="{t["chip"]}" stroke="{t["border"]}"/>')
        out.append(T(lab, cx + w / 2, y + 18.6, size, "medium", t["muted"], "middle"))
        cx += w + 8
    return "".join(out)


def pill(t, x_right, y, label, color, size=13):
    w = W(label, size, "semibold") + 24
    x = x_right - w
    return (f'<rect x="{num(x)}" y="{y}" width="{num(w)}" height="28" rx="14" fill="none" stroke="{color}" stroke-width="1.6"/>'
            + T(label, x + w / 2, y + 18.8, size, "semibold", color, "middle"))


# ---------------------------------------------------------------- scene 1: choose the firmware
RIB_ICONS = ["radio", "mouse-pointer-click", "shield-check", "plane", "smartphone", "fingerprint-pattern", "rotate-ccw-clock",
             "bluetooth", "audio-waveform", "mic"]
RIB_COLORS = ["accent", "pink", "ok", "blue"]


def ribbon(t, s, w, y, uid, theme):
    """The strengths ribbon of the first screen: chips scroll slowly in a loop, faded at both ends."""
    pink, blue = ("#f0abfc", "#93c5fd") if theme == "dark" else ("#a21caf", "#1d4ed8")
    cols = {"accent": t["accent"], "pink": pink, "ok": t["ok"], "blue": blue}
    chips, x = [], 0.0
    for i, (lab, ic) in enumerate(zip(s["rib"], RIB_ICONS)):
        cw = W(lab, 13, "semibold") + 52
        col = cols[RIB_COLORS[i % 4]]
        chips.append(f'<rect x="{num(x)}" y="{y}" width="{num(cw)}" height="34" rx="17" fill="{t["card2"]}" stroke="{t["border"]}"/>'
                     f'<circle cx="{num(x+17)}" cy="{y+17}" r="12" fill="{col}" fill-opacity=".16"/>'
                     + icon(ic, x + 10, y + 10, 14, col, 2.2)
                     + T(lab, x + 36, y + 21.6, 13, "semibold", t["text"]))
        x += cw + 10
    loop = x
    row = "".join(chips)
    defs = (f'<linearGradient id="{uid}rf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/>'
            f'<stop offset=".1" stop-color="#fff"/><stop offset=".9" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
            f'<mask id="{uid}rm"><rect x="0" y="{y-4}" width="{w}" height="42" fill="url(#{uid}rf)"/></mask>')
    body = f'<g mask="url(#{uid}rm)"><g class="rib">{row}<g transform="translate({num(loop)} 0)">{row}</g></g></g>'
    css = f".rib{{animation:rib 30s linear infinite}}@keyframes rib{{to{{transform:translateX(-{num(loop)}px)}}}}"
    return defs, body, css


def scene1(lang, theme):
    t, s = THEMES[theme], STR[lang]
    uid = "s1"
    D = 10
    w, h = 880, 480
    fdefs, fcss, fbody = frame(w, h, t, uid)
    rdefs, rbody, rcss = ribbon(t, s, w, 22, uid, theme)
    defs = fdefs + rdefs + btn_grad(uid, t)
    st, stcss = stepper(t, s, 0, uid, done_at=62, D=D)
    body = [fbody, rbody, f'<g transform="translate(0 66)">{st}</g>']
    # the switch: one side per build, badges always shown
    cy = 246  # centre line of the switch
    bw_, bh_ = 250, 78
    lx, rx = 440 - 44 - bw_, 440 + 44
    for x0, cls in ((lx, "sA"), (rx, "sB")):
        body.append(f'<rect class="{cls}" x="{x0}" y="{cy-bh_/2}" width="{bw_}" height="{bh_}" rx="16" fill="{t["card2"]}" stroke="{t["accent"]}" stroke-opacity=".55" stroke-width="1.5"/>')
    nl = W(s["noble"], 18, "bold")
    body.append(icon("radio", lx + bw_ - 16 - nl - 28, cy - 30, 20, t["accent"], 2))
    body.append(T(s["noble"], lx + bw_ - 16, cy - 13, 18, "bold", t["text"], "end"))
    body.append(pill(t, lx + bw_ - 16, cy + 2, s["rec"], t["ok"]))
    body.append(icon("bluetooth", rx + 16, cy - 30, 20, t["accent"], 2))
    body.append(T(s["ble"], rx + 44, cy - 13, 18, "bold", t["text"]))
    ew = W(s["exp"], 13, "semibold") + 24
    body.append(pill(t, rx + 16 + ew, cy + 2, s["exp"], t["warn"]))
    body.append(f'<rect x="400" y="{cy-21}" width="80" height="42" rx="21" fill="{t["card2"]}" stroke="{t["border"]}" stroke-width="1.5"/>')
    body.append(f'<rect class="sB" x="400" y="{cy-21}" width="80" height="42" rx="21" fill="none" stroke="{t["warn"]}" stroke-opacity=".6" stroke-width="1.5"/>')
    body.append(f'<circle class="knob" cx="421" cy="{cy}" r="16" fill="url(#{uid}btn)"/>')
    # "what is Bluetooth for?" pill
    yw = cy + 58
    ww = W(s["why"], 14, "semibold") + 70
    body.append(f'<rect x="{num(440-ww/2)}" y="{yw}" width="{num(ww)}" height="34" rx="17" fill="{t["accent"]}" fill-opacity=".09" stroke="{t["accent"]}" stroke-opacity=".45"/>'
                + icon("circle-question-mark", 440 - ww / 2 + 14, yw + 9, 16, t["accent"], 2)
                + T(s["why"], 440 - ww / 2 + 38, yw + 22, 14, "semibold", t["accent"])
                + icon("arrow-up-right", 440 + ww / 2 - 28, yw + 10, 14, t["accent"], 2.2))
    # what differs, for each position of the switch
    yd = yw + 52

    def diff(items, cls):
        parts, widths = [], [W(lab, 13, "medium") + 46 for _, lab in items]
        x = 440 - (sum(widths) + 8 * (len(items) - 1)) / 2
        for (plus, lab), cw in zip(items, widths):
            if plus:
                parts.append(f'<rect x="{num(x)}" y="{yd}" width="{num(cw)}" height="30" rx="15" fill="{t["okbg"]}" stroke="{t["ok"]}" stroke-opacity=".5"/>'
                             + icon("plus", x + 12, yd + 8, 14, t["ok"], 2.4) + T(lab, x + 32, yd + 19.6, 13, "medium", t["ok"]))
            else:
                lw = W(lab, 13, "medium")
                parts.append(f'<rect x="{num(x)}" y="{yd}" width="{num(cw)}" height="30" rx="15" fill="none" stroke="{t["border"]}"/>'
                             + icon("minus", x + 12, yd + 8, 14, t["muted"], 2.4) + T(lab, x + 32, yd + 19.6, 13, "medium", t["muted"])
                             + f'<path d="M{num(x+32)} {yd+15.5}h{num(lw)}" stroke="{t["muted"]}" stroke-width="1.2"/>')
            x += cw + 8
        return f'<g class="{cls}">{"".join(parts)}</g>'
    body.append(diff([(1, s["sstv"]), (1, s["wefax"]), (1, s["spec"]), (0, s["btr"])], "sA"))
    body.append(diff([(1, s["btr"]), (0, s["sstv"]), (0, s["wefax"]), (0, s["spec"])], "sB"))
    # Continue
    yc = yd + 46
    bw = W(s["cont"], 17, "bold")
    cw_ = bw + 84
    tx = 440 - (bw + 28) / 2
    body.append(f'<g class="press fb"><rect x="{num(440-cw_/2)}" y="{yc}" width="{num(cw_)}" height="48" rx="13" fill="url(#{uid}btn)"/>'
                + T(s["cont"], tx, yc + 31, 17, "bold", t["ink"])
                + icon("arrow-right", tx + bw + 8, yc + 14, 20, t["ink"], 2.4, cls="arr") + "</g>")
    # ripples + cursor
    white = t["ink"] if theme == "light" else "#ffffff"
    body.append(f'<circle class="rip1 fb" cx="440" cy="{cy}" r="14" fill="none" stroke="{t["accent"]}" stroke-width="3" opacity="0"/>')
    body.append(f'<circle class="rip2 fb" cx="440" cy="{cy}" r="14" fill="none" stroke="{t["accent"]}" stroke-width="3" opacity="0"/>')
    body.append(f'<circle class="rip3 fb" cx="440" cy="{yc+24}" r="14" fill="none" stroke="{white}" stroke-width="3" opacity="0"/>')
    body.append(f'<g class="cur">{cursor_shape(t)}</g>')
    css = fcss + rcss + stcss + kf_path("cur", [(0, 900, 520), (6, 900, 520), (16, 440, cy), (18, 440, cy, 0.86), (20, 440, cy), (30, 520, cy + 40), (38, 440, cy), (40, 440, cy, 0.86), (42, 440, cy),
                                            (54, 440, yc + 24), (56, 440, yc + 24, 0.86), (58, 440, yc + 24), (72, 470, yc + 40), (86, 900, 520), (100, 900, 520)], D)
    css += f"""
.sA{{animation:sA {D}s infinite}}@keyframes sA{{0%,19%{{opacity:1}}21%,40%{{opacity:0}}42%,100%{{opacity:1}}}}
.sB{{opacity:0;animation:sB {D}s infinite}}@keyframes sB{{0%,19%{{opacity:0}}21%,40%{{opacity:1}}42%,100%{{opacity:0}}}}
.knob{{animation:knob {D}s infinite cubic-bezier(.2,.7,.2,1)}}@keyframes knob{{0%,18%{{transform:translateX(0)}}22%,40%{{transform:translateX(38px)}}44%,100%{{transform:translateX(0)}}}}
.press{{animation:press {D}s infinite}}@keyframes press{{0%,55%{{transform:scale(1)}}57%{{transform:scale(.95)}}60%,100%{{transform:scale(1)}}}}
.arr{{animation:arr 1.2s ease-in-out infinite}}@keyframes arr{{50%{{transform:translateX(4px)}}}}
.rip1{{animation:rip1 {D}s infinite}}@keyframes rip1{{0%,17%{{opacity:0;transform:scale(.3)}}18%{{opacity:.9;transform:scale(.3)}}27%,100%{{opacity:0;transform:scale(2.6)}}}}
.rip2{{animation:rip2 {D}s infinite}}@keyframes rip2{{0%,39%{{opacity:0;transform:scale(.3)}}40%{{opacity:.9;transform:scale(.3)}}49%,100%{{opacity:0;transform:scale(2.6)}}}}
.rip3{{animation:rip3 {D}s infinite}}@keyframes rip3{{0%,55%{{opacity:0;transform:scale(.3)}}56%{{opacity:.9;transform:scale(.3)}}65%,100%{{opacity:0;transform:scale(2.6)}}}}
"""
    title = {"en": "Step 1: the strengths scroll by; one switch picks the firmware, without Bluetooth is recommended",
             "fr": "Étape 1 : les points forts défilent ; un interrupteur choisit le firmware, sans Bluetooth est recommandé"}[lang]
    return svg_doc(w, h, "".join(body), css, title, defs)


# ---------------------------------------------------------------- scene 2: fetched and verified
def scene2(lang, theme):
    t, s = THEMES[theme], STR[lang]
    uid = "s2"
    D = 9
    w, h = 880, 440
    fdefs, fcss, fbody = frame(w, h, t, uid)
    defs = fdefs + btn_grad(uid, t) + (
        f'<linearGradient id="{uid}ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{t["g1"]}"/><stop offset="1" stop-color="#ec4899"/></linearGradient>'
        f'<filter id="{uid}glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="12"/></filter>')
    st, stcss = stepper(t, s, 1, uid, done_at=74, D=D)
    body = [fbody, st]
    rx, ry, r = 230, 262, 82
    # falling bits
    bits = []
    rnd = random.Random(7)
    for i in range(9):
        bx = rx - 36 + rnd.random() * 72
        dl = round(rnd.random() * 1.2, 2)
        bw = 6 + rnd.random() * 10
        bits.append(f'<rect class="bit" style="animation-delay:-{dl}s" x="{num(bx)}" y="{ry-150}" width="{num(bw)}" height="5" rx="2.5" fill="{t["accent"]}"/>')
    body.append(f'<g class="bits">{"".join(bits)}</g>')
    body.append(f'<circle class="okglow fb" cx="{rx}" cy="{ry}" r="{r}" fill="{t["ok"]}" opacity="0" filter="url(#{uid}glow)"/>')
    body.append(f'<circle cx="{rx}" cy="{ry}" r="{r}" fill="{t["bg"]}" stroke="{t["track"]}" stroke-width="10"/>')
    body.append(f'<circle class="ring" cx="{rx}" cy="{ry}" r="{r}" fill="none" stroke="url(#{uid}ring)" stroke-width="10" stroke-linecap="round" pathLength="1" stroke-dasharray="1" transform="rotate(-90 {rx} {ry})"/>')
    body.append(f'<circle class="okring" cx="{rx}" cy="{ry}" r="{r}" fill="none" stroke="{t["ok"]}" stroke-width="10" opacity="0"/>')
    body.append(f'<g class="dl"><g class="bob">{icon("cloud-download", rx-30, ry-30, 60, t["accent"], 2)}</g></g>')
    body.append(f'<g class="shield fb" opacity="0">{icon("shield-check", rx-32, ry-32, 64, t["ok"], 2)}</g>')
    body.append(f'<g class="fetching">{T(s["fetching"], rx, ry + r + 42, 15, "medium", t["muted"], "middle")}</g>')
    vw = W(s["verified"], 16, "bold") + 64
    body.append(f'<g class="verified fb" opacity="0"><rect x="{num(rx-vw/2)}" y="{ry+r+18}" width="{num(vw)}" height="38" rx="19" fill="{t["okbg"]}" stroke="{t["ok"]}" stroke-width="1.6"/>'
                + icon("check", rx - vw / 2 + 16, ry + r + 28, 18, t["ok"], 3)
                + T(s["verified"], rx - vw / 2 + 42, ry + r + 43, 16, "bold", t["ok"]) + "</g>")
    # right column
    x0 = 400
    body.append(T(s["fw_title"], x0, 158, 26, "bold", t["text"]))
    body.append(T(s["fw_sub"], x0, 184, 15, "regular", t["muted"]))
    rows = [s["c1"], s["c2"], s["c3"], s["c4"]]
    css_rows = ""
    for i, lab in enumerate(rows):
        y = 214 + i * 48
        a = 40 + i * 7
        body.append(f'<rect x="{x0}" y="{y}" width="420" height="40" rx="12" fill="{t["bg"]}" stroke="{t["border"]}"/>'
                    f'<circle cx="{x0+22}" cy="{y+20}" r="11" fill="none" stroke="{t["border"]}" stroke-width="1.6"/>'
                    f'<g class="row{i}">' + T(lab, x0 + 44, y + 25.5, 15, "medium", t["text"]) + "</g>"
                    f'<g class="okc{i} fb"><circle cx="{x0+22}" cy="{y+20}" r="11" fill="{t["okbg"]}" stroke="{t["ok"]}" stroke-width="1.6"/></g>'
                    f'<path class="tick{i}" d="M{x0+16.5} {y+20.5} l4 4 l7.5 -8" fill="none" stroke="{t["ok"]}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"/>')
        css_rows += (f".row{i}{{animation:row{i} {D}s infinite}}@keyframes row{i}{{0%,{a}%{{opacity:.4}}{a+3}%,95%{{opacity:1}}100%{{opacity:.4}}}}"
                     f".okc{i}{{animation:okc{i} {D}s infinite}}@keyframes okc{i}{{0%,{a}%{{opacity:0;transform:scale(.4)}}{a+2}%{{opacity:1;transform:scale(1.25)}}{a+4}%,95%{{opacity:1;transform:scale(1)}}100%{{opacity:0}}}}"
                     f".tick{i}{{animation:tick{i} {D}s infinite}}@keyframes tick{i}{{0%,{a+1}%{{stroke-dashoffset:1}}{a+5}%,95%{{stroke-dashoffset:0}}100%{{stroke-dashoffset:1}}}}")
    css = fcss + stcss + css_rows + f"""
.bits{{animation:bits {D}s infinite}}@keyframes bits{{0%,2%{{opacity:0}}5%,34%{{opacity:1}}38%,100%{{opacity:0}}}}
.bit{{animation:bit 1.2s linear infinite}}@keyframes bit{{0%{{transform:translateY(0);opacity:0}}20%{{opacity:1}}75%{{opacity:1}}100%{{transform:translateY(125px);opacity:0}}}}
.ring{{animation:ring {D}s infinite}}@keyframes ring{{0%,3%{{stroke-dashoffset:1}}36%,100%{{stroke-dashoffset:0}}}}
.okring{{animation:okr {D}s infinite}}@keyframes okr{{0%,36%{{opacity:0}}39%,94%{{opacity:1}}100%{{opacity:0}}}}
.okglow{{animation:okg {D}s infinite}}@keyframes okg{{0%,36%{{opacity:0}}40%{{opacity:.55}}60%,94%{{opacity:.25}}100%{{opacity:0}}}}
.dl{{animation:dl {D}s infinite}}@keyframes dl{{0%,34%{{opacity:1}}37%,96%{{opacity:0}}100%{{opacity:1}}}}
.bob{{animation:bob 1.2s ease-in-out infinite}}@keyframes bob{{50%{{transform:translateY(5px)}}}}
.shield{{animation:shield {D}s infinite}}@keyframes shield{{0%,36%{{opacity:0;transform:scale(.4)}}40%{{opacity:1;transform:scale(1.15)}}43%,94%{{opacity:1;transform:scale(1)}}100%{{opacity:0;transform:scale(1)}}}}
.fetching{{animation:fe {D}s infinite}}@keyframes fe{{0%,34%{{opacity:1}}37%,97%{{opacity:0}}100%{{opacity:1}}}}
.verified{{animation:ve {D}s infinite}}@keyframes ve{{0%,68%{{opacity:0;transform:scale(.7)}}72%{{opacity:1;transform:scale(1.08)}}75%,93%{{opacity:1;transform:scale(1)}}96%,100%{{opacity:0}}}}
"""
    title = {"en": "Step 2: the firmware is fetched for you and verified", "fr": "Étape 2 : le firmware est récupéré pour vous et vérifié"}[lang]
    return svg_doc(w, h, "".join(body), css, title, defs)


# ---------------------------------------------------------------- scene 3: plug, power on, install
def radio(uid):
    """Stylised ATS Mini V4 (same drawing as src/ui/art.ts), in its own 260x150 space."""
    bars = []
    for i in range(24):
        hg = 3 + ((i * 7) % 11)
        bars.append(f'<rect class="bar b{i%6} fb" x="{40+i*5}" y="{114-hg}" width="3" height="{hg}" rx="1"/>')
    freq = FONTS["monobold"].path("15545", 66, 84, 25)[0]
    unit = FONTS["mono"].path("kHz", 140, 84, 8)[0]
    band = FONTS["mono"].path("ALL", 68, 60, 9)[0]
    knob = "".join(f'<path d="M{92+i*26} 26 h18 l-3 5 h-12z" fill="#8d889b"/>' for i in range(3))
    return f"""
<defs>
<linearGradient id="{uid}knob" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3644"/><stop offset="1" stop-color="#0f0d14"/></linearGradient>
<linearGradient id="{uid}body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2536"/><stop offset=".12" stop-color="#131119"/><stop offset="1" stop-color="#131119"/></linearGradient>
<linearGradient id="{uid}rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c4b5fd"/><stop offset="1" stop-color="#7c3aed"/></linearGradient>
<clipPath id="{uid}scr"><rect x="36" y="46" width="128" height="74" rx="4"/></clipPath>
</defs>
<rect x="42" y="14" width="12" height="14" rx="2" fill="#c9a94a"/><rect x="40" y="18" width="16" height="3" fill="#e8cf7a"/><rect x="40" y="23" width="16" height="3" fill="#e8cf7a"/>
<rect x="8" y="26" width="244" height="116" rx="16" fill="url(#{uid}body)" stroke="#2a2536" stroke-width="2"/>
{knob}
<rect x="30" y="40" width="140" height="86" rx="7" fill="#030207" stroke="#2a2536"/>
<rect x="36" y="46" width="128" height="74" rx="4" fill="#06050b"/>
<g clip-path="url(#{uid}scr)">
<rect x="40" y="50" width="22" height="30" rx="2" fill="none" stroke="#4c4466"/>
{''.join(f'<rect x="43" y="{54+i*6}" width="{14-(i%2)*4}" height="2" fill="#6b6390"/>' for i in range(4))}
<path d="{band}" fill="#c4b5fd"/><path d="{freq}" fill="#f3f0ff"/><path d="{unit}" fill="#a49cbf"/>
<rect x="140" y="52" width="18" height="7" rx="1.5" fill="none" stroke="#4ade80"/><rect class="batt" x="142" y="54" width="11" height="3" fill="#4ade80"/>
<g fill="url(#{uid}rg)">{''.join(bars)}</g>
<path d="M40 116 H160" stroke="#4c4466"/><path d="M100 92 l-3 -4 h6z" fill="#f87171"/>
<rect class="scroff" x="36" y="46" width="128" height="74" fill="#06050b"/>
</g>
<circle cx="211" cy="84" r="29" fill="#05040a" opacity=".6"/>
<g class="knob"><circle cx="211" cy="82" r="26" fill="url(#{uid}knob)" stroke="#00000055"/><circle cx="211" cy="82" r="17" fill="none" stroke="#ffffff22"/>
<rect x="209.5" y="60" width="3" height="10" rx="1.5" fill="#a78bfa"/></g>
"""


def scene3(lang, theme):
    t, s = THEMES[theme], STR[lang]
    uid = "s3"
    D = 10
    w, h = 880, 440
    fdefs, fcss, fbody = frame(w, h, t, uid)
    defs = fdefs + btn_grad(uid, t) + (
        f'<linearGradient id="{uid}bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{t["g1"]}"/><stop offset="1" stop-color="#ec4899"/></linearGradient>'
        f'<linearGradient id="{uid}metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e5e7eb"/><stop offset="1" stop-color="#9ca3af"/></linearGradient>'
        f'<filter id="{uid}glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>')
    st, stcss = stepper(t, s, 2, uid)
    body = [fbody, st]
    # radio, scaled
    sc = 1.3
    ox, oy = 34, 150
    # screen glow behind the radio when on
    body.append(f'<rect class="onglow" x="{ox+30*sc}" y="{oy+40*sc}" width="{140*sc}" height="{86*sc}" rx="20" fill="{t["accent2"]}" opacity="0" filter="url(#{uid}glow)"/>')
    # cable (behind the radio), plug enters the right side of the body
    py = oy + 112 * sc
    px = ox + 252 * sc
    cable = (f'<g class="plug"><path d="M{px+30} {py} C {px+70} {py}, {px+60} {h-30}, {px+110} {h+20}" fill="none" stroke="#4b4560" stroke-width="9" stroke-linecap="round"/>'
             f'<rect x="{px+8}" y="{py-9}" width="30" height="18" rx="5" fill="#2a2536" stroke="#4b4560"/>'
             f'<rect x="{px-6}" y="{py-5}" width="16" height="10" rx="3" fill="url(#{uid}metal)"/></g>')
    body.append(cable)
    body.append(f'<g transform="translate({ox} {oy}) scale({sc})">{radio(uid)}</g>')
    body.append(f'<circle class="spark fb" cx="{px}" cy="{py}" r="10" fill="none" stroke="{t["accent"]}" stroke-width="3" opacity="0"/>')
    # right panel
    x0, pw = 470, 360
    body.append(f'<rect x="{x0}" y="128" width="{pw}" height="270" rx="20" fill="{t["bg"]}" stroke="{t["border"]}" stroke-width="1.5"/>')
    rows = [(s["p1"], "usb"), (s["p2"], "zap"), (s["p3"], "plug")]
    rcss = ""
    rws = []
    for i, (lab, ic) in enumerate(rows):
        y = 150 + i * 62
        a = 10 + i * 10
        rws.append(f'<circle cx="{x0+40}" cy="{y+24}" r="18" fill="{t["card2"]}" stroke="{t["border"]}"/>'
                   + icon(ic, x0 + 30, y + 14, 20, t["muted"], 2)
                   + f'<g class="pk{i} fb" opacity="0"><circle cx="{x0+40}" cy="{y+24}" r="18" fill="{t["ok"]}"/>{icon("check", x0 + 30, y + 14, 20, t["ink"] if theme=="dark" else "#ffffff", 3)}</g>'
                   + T(lab, x0 + 70, y + 29.5, 14 if lang == "fr" else 15, "medium", t["text"]))
        rcss += f".pk{i}{{animation:pk{i} {D}s infinite}}@keyframes pk{i}{{0%,{a}%{{opacity:0;transform:scale(.5)}}{a+2}%{{opacity:1;transform:scale(1.15)}}{a+4}%,100%{{opacity:1;transform:scale(1)}}}}"
    body.append(f'<g class="rows">{"".join(rws)}</g>')
    # install progress
    bx, by, bw = x0 + 30, 268, pw - 60
    inst = (f'<g class="inst">'
            + f'<g class="lw">{T(s["writing"], x0 + pw/2, 232, 16, "semibold", t["text"], "middle")}</g>'
            + f'<g class="lv">{T(s["verifying"], x0 + pw/2, 232, 15, "semibold", t["text"], "middle")}</g>'
            + f'<rect x="{bx}" y="{by}" width="{bw}" height="14" rx="7" fill="{t["track"]}"/>'
            + f'<rect class="fill" x="{bx}" y="{by}" width="{bw}" height="14" rx="7" fill="url(#{uid}bar)"/>'
            + f'<rect class="shine" x="{bx}" y="{by}" width="40" height="14" rx="7" fill="#ffffff" opacity=".35"/>'
            + "</g>")
    body.append(inst)
    # done
    dn = (f'<g class="done">'
          f'<circle class="dcirc fb" cx="{x0+pw/2}" cy="208" r="38" fill="{t["ok"]}"/>'
          + icon("party-popper", x0 + pw / 2 - 19, 189, 38, t["ink"] if theme == "dark" else "#ffffff", 2.2)
          + T(s["done"], x0 + pw / 2, 290, 34, "bold", t["text"], "middle")
          + T(s["restart"], x0 + pw / 2, 324, 13.5 if lang == "fr" else 14.5, "regular", t["muted"], "middle")
          + "</g>")
    body.append(dn)
    # confetti
    rnd = random.Random(42)
    cols = [t["accent"], "#ec4899", t["ok"], "#fbbf24", "#60a5fa", "#f472b6"]
    conf, ccss = [], ""
    cx0, cy0 = x0 + pw / 2, 208
    for i in range(34):
        ang = rnd.uniform(-math.pi, 0)
        dist = rnd.uniform(90, 260)
        dx, dy = math.cos(ang) * dist, math.sin(ang) * dist * 0.75
        fall = rnd.uniform(120, 230)
        rot = rnd.choice([-1, 1]) * rnd.uniform(180, 540)
        c = cols[i % len(cols)]
        shape = (f'<rect x="-4" y="-2" width="8" height="4" rx="1" fill="{c}"/>' if i % 3 else f'<circle r="3" fill="{c}"/>')
        conf.append(f'<g transform="translate({num(cx0)} {cy0})"><g class="cf{i}" opacity="0">{shape}</g></g>')
        st0 = 74 + rnd.uniform(0, 2)
        ccss += (f".cf{i}{{animation:cf{i} {D}s infinite cubic-bezier(.2,.7,.3,1)}}@keyframes cf{i}{{0%,{st0:.1f}%{{opacity:0;transform:translate(0,0) rotate(0)}}"
                 f"{st0+0.5:.1f}%{{opacity:1;transform:translate(0,0) rotate(0)}}{st0+7:.1f}%{{opacity:1;transform:translate({dx:.0f}px,{dy:.0f}px) rotate({rot/3:.0f}deg)}}"
                 f"{min(st0+20, 97):.1f}%{{opacity:0;transform:translate({dx*1.15:.0f}px,{dy+fall:.0f}px) rotate({rot:.0f}deg)}}100%{{opacity:0}}}}")
    body.append("".join(conf))
    css = fcss + stcss + rcss + ccss + f"""
.plug{{animation:plug {D}s infinite cubic-bezier(.3,.7,.2,1)}}@keyframes plug{{0%,2%{{transform:translate(120px,40px);opacity:0}}4%{{opacity:1}}10%,95%{{transform:translate(0,0);opacity:1}}100%{{transform:translate(120px,40px);opacity:0}}}}
.spark{{animation:spark {D}s infinite}}@keyframes spark{{0%,9.5%{{opacity:0;transform:scale(.3)}}10.5%{{opacity:1;transform:scale(.6)}}16%,100%{{opacity:0;transform:scale(2.2)}}}}
.scroff{{animation:scroff {D}s infinite}}@keyframes scroff{{0%,19%{{opacity:1}}22%,95%{{opacity:0}}100%{{opacity:1}}}}
.onglow{{animation:onglow {D}s infinite}}@keyframes onglow{{0%,19%{{opacity:0}}23%,95%{{opacity:.45}}100%{{opacity:0}}}}
.knob{{transform-origin:211px 82px;animation:knob {D}s infinite ease-in-out}}@keyframes knob{{0%,15%{{transform:rotate(0)}}21%{{transform:rotate(80deg)}}100%{{transform:rotate(80deg)}}}}
.bar{{animation:eq 1.1s ease-in-out infinite;transform-origin:bottom}}
.b0{{animation-delay:-.1s}}.b1{{animation-delay:-.5s}}.b2{{animation-delay:-.3s}}.b3{{animation-delay:-.8s}}.b4{{animation-delay:-.2s}}.b5{{animation-delay:-.65s}}
@keyframes eq{{0%,100%{{transform:scaleY(.5)}}50%{{transform:scaleY(1.35)}}}}
.rows{{animation:rows {D}s infinite}}@keyframes rows{{0%,38%{{opacity:1;transform:translateY(0)}}41%,97%{{opacity:0;transform:translateY(-14px)}}100%{{opacity:1;transform:translateY(0)}}}}
.inst{{animation:inst {D}s infinite}}@keyframes inst{{0%,39%{{opacity:0}}42%,71%{{opacity:1}}73%,100%{{opacity:0}}}}
.lw{{animation:lw {D}s infinite}}@keyframes lw{{0%,62%{{opacity:1}}63%,100%{{opacity:0}}}}
.lv{{animation:lv {D}s infinite}}@keyframes lv{{0%,62%{{opacity:0}}63%,100%{{opacity:1}}}}
.fill{{transform-box:fill-box;transform-origin:left;animation:fill {D}s infinite}}@keyframes fill{{0%,42%{{transform:scaleX(.02)}}62%,100%{{transform:scaleX(1)}}}}
.shine{{animation:shine 1.1s linear infinite}}@keyframes shine{{0%{{transform:translateX(0);opacity:0}}30%{{opacity:.35}}100%{{transform:translateX({bw-40}px);opacity:0}}}}
.done{{animation:done {D}s infinite}}@keyframes done{{0%,73%{{opacity:0}}75%,96%{{opacity:1}}100%{{opacity:0}}}}
.dcirc{{animation:dcirc {D}s infinite}}@keyframes dcirc{{0%,73%{{transform:scale(.4)}}76%{{transform:scale(1.12)}}78%,100%{{transform:scale(1)}}}}
"""
    title = {"en": "Step 3: plug in the radio, switch it on, install. Done!", "fr": "Étape 3 : branchez la radio, allumez-la, installez. C'est fait !"}[lang]
    return svg_doc(w, h, "".join(body), css, title, defs)


# ---------------------------------------------------------------- CTA button
def cta(lang):
    s = STR[lang]
    uid = "cta"
    tw = max(W(s["cta"], 30, "displaybold"), W(s["cta_sub"], 14.5, "medium"))
    bw = int(96 + tw + 92)
    w, h = bw + 60, 150
    x, y, bh = 30, 30, 90
    r = bh / 2
    defs = (
        f'<linearGradient id="{uid}g" x1="0" y1="0" x2="1" y2="0" gradientUnits="objectBoundingBox">'
        f'<stop offset="0" stop-color="#7c3aed"/><stop offset=".5" stop-color="#a855f7"/><stop offset="1" stop-color="#db2777"/></linearGradient>'
        f'<linearGradient id="{uid}hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".28"/><stop offset=".5" stop-color="#ffffff" stop-opacity="0"/></linearGradient>'
        f'<linearGradient id="{uid}sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
        f'<clipPath id="{uid}c"><rect x="{x}" y="{y}" width="{bw}" height="{bh}" rx="{r}"/></clipPath>'
        f'<filter id="{uid}b" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="12"/></filter>'
    )
    cxl = x + 50
    body = (
        f'<rect class="glow fb" x="{x+10}" y="{y+14}" width="{bw-20}" height="{bh-6}" rx="{r}" fill="url(#{uid}g)" filter="url(#{uid}b)" opacity=".55"/>'
        f'<rect class="ring1 fb" x="{x}" y="{y}" width="{bw}" height="{bh}" rx="{r}" fill="none" stroke="#a855f7" stroke-width="3"/>'
        f'<rect class="ring2 fb" x="{x}" y="{y}" width="{bw}" height="{bh}" rx="{r}" fill="none" stroke="#a855f7" stroke-width="3"/>'
        f'<g class="btn fb">'
        f'<rect x="{x}" y="{y}" width="{bw}" height="{bh}" rx="{r}" fill="url(#{uid}g)"/>'
        f'<g clip-path="url(#{uid}c)"><rect class="sweep" x="{x-140}" y="{y-20}" width="110" height="{bh+40}" fill="url(#{uid}sh)" transform="skewX(-20)"/></g>'
        f'<rect x="{x}" y="{y}" width="{bw}" height="{bh}" rx="{r}" fill="url(#{uid}hi)"/>'
        f'<rect x="{x+.75}" y="{y+.75}" width="{bw-1.5}" height="{bh-1.5}" rx="{r}" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="1.5"/>'
        f'<circle cx="{cxl}" cy="{y+bh/2}" r="30" fill="#ffffff" fill-opacity=".18"/>'
        f'<circle cx="{cxl}" cy="{y+bh/2}" r="30" fill="none" stroke="#fff" stroke-opacity=".35"/>'
        f'<g class="bolt fb">{icon("zap", cxl-17, y+bh/2-17, 34, "#ffffff", 2.2, fill="#ffffff")}</g>'
        + T(s["cta"], x + 96, y + 50, 30, "displaybold", "#ffffff")
        + T(s["cta_sub"], x + 97, y + 72, 14.5, "medium", "#ffffff", extra=' fill-opacity=".85"')
        + f'<circle cx="{x+bw-46}" cy="{y+bh/2}" r="24" fill="#ffffff"/>'
        + f'<g class="arrow">{icon("arrow-right", x+bw-58, y+bh/2-12, 24, "#7c3aed", 2.8)}</g>'
        + "</g>"
    )
    css = """
.btn{animation:breathe 2.4s ease-in-out infinite}@keyframes breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.025)}}
.glow{animation:glow 2.4s ease-in-out infinite}@keyframes glow{0%,100%{opacity:.45}50%{opacity:.85}}
.ring1,.ring2{opacity:0;animation:ring 2.4s ease-out infinite}.ring2{animation-delay:1.2s}
@keyframes ring{0%{opacity:.7;transform:scale(1)}100%{opacity:0;transform:scale(1.08,1.3)}}
.sweep{animation:sweep 3.2s ease-in-out infinite}@keyframes sweep{0%,35%{transform:skewX(-20deg) translateX(0)}75%,100%{transform:skewX(-20deg) translateX(%dpx)}}
.bolt{animation:bolt 2.4s ease-in-out infinite}@keyframes bolt{0%,40%,60%,100%{transform:scale(1) rotate(0)}45%{transform:scale(1.25) rotate(-8deg)}52%{transform:scale(.95) rotate(6deg)}}
.arrow{animation:arrow 1.2s ease-in-out infinite}@keyframes arrow{50%{transform:translateX(5px)}}
""".replace("%d", str(bw + 300))
    title = {"en": "Flash my ATS Mini: open the web flasher", "fr": "Flasher mon ATS Mini : ouvrir le flasheur web"}[lang]
    return svg_doc(w, h, body, css, title, defs)


# ---------------------------------------------------------------- secondary buttons (docs, guestbook)
def small_btn(lang, theme, kind):
    t, s = THEMES[theme], STR[lang]
    uid = kind
    label, sub, ic = (s["docs"], s["docs_sub"], "book-open-text") if kind == "docs" else (s["gb"], s["gb_sub"], "heart")
    tw = max(W(x, 19, "bold") for x in (s["docs"], s["gb"]))
    bw = int(76 + tw + 56)
    w, h = bw + 24, 96
    x, y, bh = 12, 12, 72
    r = 22
    col2 = "#ec4899" if kind == "gb" else t["g1"]
    defs = (f'<linearGradient id="{uid}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{t["g1"]}"/><stop offset="1" stop-color="#ec4899"/></linearGradient>')
    per = 2 * (bw + bh) - 8 * r + 2 * math.pi * r
    body = (
        f'<rect x="{x}" y="{y}" width="{bw}" height="{bh}" rx="{r}" fill="{t["card"]}" stroke="{t["border"]}" stroke-width="1.5"/>'
        f'<rect class="trail" x="{x}" y="{y}" width="{bw}" height="{bh}" rx="{r}" fill="none" stroke="url(#{uid}g)" stroke-width="2.5" stroke-linecap="round" pathLength="100" stroke-dasharray="22 78"/>'
        f'<rect x="{x+14}" y="{y+14}" width="44" height="44" rx="13" fill="{t["card2"]}"/>'
        f'<g class="ic fb">{icon(ic, x+24, y+24, 24, col2, 2.2, fill=("#ec489933" if kind=="gb" else "none"))}</g>'
        + (f'<g class="spark1 fb">{icon("sparkles", x+44, y+10, 14, t["accent"], 2)}</g>' if kind == "docs" else "")
        + T(label, x + 72, y + 32, 19, "bold", t["text"])
        + T(sub, x + 72, y + 52, 13, "medium", t["muted"])
        + f'<g class="arr">{icon("arrow-right", x+bw-38, y+bh/2-10, 20, t["accent"], 2.4)}</g>'
    )
    if kind == "gb":
        anim = ".ic{animation:beat 1.6s ease-in-out infinite}@keyframes beat{0%,40%,100%{transform:scale(1)}15%{transform:scale(1.22)}28%{transform:scale(1.08)}}"
    else:
        anim = (".ic{animation:flip 3s ease-in-out infinite}@keyframes flip{0%,70%,100%{transform:rotate(0)}78%{transform:rotate(-8deg)}86%{transform:rotate(5deg)}}"
                ".spark1{animation:tw 3s ease-in-out infinite}@keyframes tw{0%,60%,100%{opacity:0;transform:scale(.4)}75%{opacity:1;transform:scale(1.1)}}")
    css = anim + """
.trail{animation:trail 4s linear infinite}@keyframes trail{to{stroke-dashoffset:-100}}
.arr{animation:arr 1.3s ease-in-out infinite}@keyframes arr{50%{transform:translateX(4px)}}
"""
    title = f"{label}: {sub}"
    return svg_doc(w, h, body, css, title.replace("'", "’"), defs)


for lang in ("en", "fr"):
    (OUT / f"flash-button-{lang}.svg").write_text(cta(lang))
    for theme in ("dark", "light"):
        (OUT / f"step-1-{lang}-{theme}.svg").write_text(scene1(lang, theme))
        (OUT / f"step-2-{lang}-{theme}.svg").write_text(scene2(lang, theme))
        (OUT / f"step-3-{lang}-{theme}.svg").write_text(scene3(lang, theme))
        (OUT / f"docs-button-{lang}-{theme}.svg").write_text(small_btn(lang, theme, "docs"))
        (OUT / f"guestbook-button-{lang}-{theme}.svg").write_text(small_btn(lang, theme, "gb"))
print("ok")
