/**
 * Confetti and sparkles for a successful install. Pure canvas, no dependency, removed when done.
 * Skipped entirely when the user prefers reduced motion.
 */
const COLORS = ["#a78bfa", "#8b5cf6", "#c4b5fd", "#f0abfc", "#facc15", "#4ade80", "#ffffff"];

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  w: number;
  h: number;
  color: string;
  kind: "confetti" | "sparkle";
  life: number;
  phase: number;
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function celebrate(origin: Element | null, durationMs = 3600): void {
  if (prefersReducedMotion() || typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.className = "celebrate";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  document.body.append(canvas);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const resize = () => {
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  resize();
  addEventListener("resize", resize);

  const box = origin?.getBoundingClientRect();
  const ox = box ? box.left + box.width / 2 : innerWidth / 2;
  const oy = box ? box.top + box.height / 2 : innerHeight / 3;
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const pieces: Piece[] = [];
  const burst = (x: number, y: number, n: number, spread: number, speed: number) => {
    for (let i = 0; i < n; i++) {
      const angle = -Math.PI / 2 + rand(-spread, spread);
      const v = rand(speed * 0.45, speed);
      const sparkle = Math.random() < 0.28;
      pieces.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        rot: rand(0, Math.PI * 2),
        vrot: rand(-0.25, 0.25),
        w: sparkle ? rand(5, 10) : rand(6, 11),
        h: sparkle ? 0 : rand(3, 6),
        color: sparkle ? (Math.random() < 0.5 ? "#fde68a" : "#ffffff") : COLORS[Math.floor(Math.random() * COLORS.length)],
        kind: sparkle ? "sparkle" : "confetti",
        life: rand(0.75, 1),
        phase: rand(0, Math.PI * 2),
      });
    }
  };
  burst(ox, oy, 150, 1.25, 17);
  // Two side cannons for a festive feel.
  setTimeout(() => {
    burst(0, innerHeight * 0.85, 60, 0.35, 22);
    for (const p of pieces.slice(-60)) p.vx = Math.abs(p.vx) + 4;
    burst(innerWidth, innerHeight * 0.85, 60, 0.35, 22);
    for (const p of pieces.slice(-60)) p.vx = -Math.abs(p.vx) - 4;
  }, 260);

  const start = performance.now();
  let last = start;
  const star = (x: number, y: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rr = i % 2 === 0 ? r : r * 0.28;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  };
  const frame = (now: number) => {
    const dt = Math.min(2.5, (now - last) / 16.67);
    last = now;
    const t = (now - start) / durationMs;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of pieces) {
      p.vy += 0.38 * dt;
      p.vx *= 0.985 ** dt;
      p.vy *= 0.985 ** dt;
      p.x += p.vx * dt + Math.sin(now / 260 + p.phase) * 0.6;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      const alpha = Math.max(0, Math.min(1, (p.life - t) * 4));
      if (alpha <= 0) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.kind === "sparkle") {
        const twinkle = 0.55 + 0.45 * Math.sin(now / 90 + p.phase);
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        star(p.x, p.y, p.w * twinkle);
        ctx.shadowBlur = 0;
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(now / 180 + p.phase)); // paper flutter
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    if (now - start < durationMs) requestAnimationFrame(frame);
    else {
      removeEventListener("resize", resize);
      canvas.remove();
    }
  };
  requestAnimationFrame(frame);
}
