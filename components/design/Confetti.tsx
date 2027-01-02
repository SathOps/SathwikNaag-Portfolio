'use client';
import { useEffect, useRef } from 'react';

const GOLD = ['#f6dc9a', '#d9b25c', '#b98f42', '#fff0c8', '#94773f', '#c9cede'];
/** far, middle, near, right up against the lens: size in px, softness, fall speed, share of the pieces */
const LAYERS = [
  { size: 6, soft: 0, fall: 13, share: 0.5, alpha: 0.6 },
  { size: 11, soft: 0, fall: 21, share: 0.33, alpha: 0.9 },
  { size: 24, soft: 5, fall: 34, share: 0.12, alpha: 0.75 },
  { size: 52, soft: 15, fall: 52, share: 0.05, alpha: 0.6 },
];
type Piece = { x: number; y: number; l: number; c: number; w: number; r: number; spin: number; t: number; flip: number; sway: number };

/** one piece of paper, softened with a shadow (Safari has no canvas blur) */
function sprite(color: string, size: number, soft: number) {
  const pad = soft * 3 + 2;
  const c = document.createElement('canvas');
  c.width = size * 2.2 + pad * 2;
  c.height = size + pad * 2;
  const g = c.getContext('2d')!;
  if (soft) {
    g.shadowColor = color;
    g.shadowBlur = soft * 2;
    g.shadowOffsetX = 4000;
    g.translate(-4000, 0);
    g.fillStyle = color;
  } else {
    const s = g.createLinearGradient(pad, 0, c.width - pad, 0);
    s.addColorStop(0, color);
    s.addColorStop(0.55, '#fff6dc');
    s.addColorStop(0.7, color);
    s.addColorStop(1, '#5a4520');
    g.fillStyle = s;
  }
  g.fillRect(pad, pad, size * 2.2, size);
  return c;
}

/** Gold paper drifting down behind the boards. Runs only while on screen. */
export default function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const art = LAYERS.map((l) => GOLD.map((c) => sprite(c, l.size, l.soft)));
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let seen = false;
    let bits: Piece[] = [];

    const draw = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      // the section is taller than the window: paint only the part that shows
      const box = cv.getBoundingClientRect();
      const top = Math.max(0, -box.top - 80);
      const end = Math.min(h, innerHeight - box.top + 80);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, top, w, Math.max(0, end - top));
      for (const b of bits) {
        const l = LAYERS[b.l];
        b.t += dt;
        b.y += l.fall * (1 + 0.35 * Math.sin(b.t * b.flip)) * dt;
        if (b.y > h + 90) b.y = -90;
        if (b.y < top - 90 || b.y > end + 90) continue;
        const s = art[b.l][b.c];
        const a = b.r + b.t * b.spin;
        const f = Math.cos(b.t * b.flip * 1.7 + b.r);
        const sy = Math.abs(f) * 0.92 + 0.08;
        const cos = Math.cos(a) * dpr;
        const sin = Math.sin(a) * dpr;
        const x = b.x + Math.sin(b.t * 0.6 + b.r) * b.sway;
        ctx.setTransform(cos * b.w, sin * b.w, -sin * sy, cos * sy, x * dpr, b.y * dpr);
        ctx.globalAlpha = l.alpha * (f > 0 ? 1 : 0.6);
        ctx.drawImage(s, -s.width / 2, -s.height / 2);
      }
      ctx.globalAlpha = 1;
    };
    const loop = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(loop);
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (!seen) return;
      if (still) draw(0);
      else raf = requestAnimationFrame(loop);
    };
    const size = () => {
      const nw = cv.offsetWidth;
      const nh = cv.offsetHeight;
      if (nw === w && nh === h) return;
      const first = nw !== w;
      w = nw;
      h = nh;
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      if (first) {
        const n = Math.min(340, Math.round((w * h) / 6000));
        bits = Array.from({ length: n }, (_, i) => {
          let k = (i + 0.5) / n;
          let l = 0;
          while (l < LAYERS.length - 1 && k > LAYERS[l].share) k -= LAYERS[l++].share;
          return { x: Math.random() * w, y: Math.random() * h, l, c: (Math.random() * GOLD.length) | 0, w: 0.6 + Math.random() * 0.8, r: Math.random() * 6.3, spin: (Math.random() - 0.5) * 0.9, t: Math.random() * 20, flip: 0.5 + Math.random() * 1.1, sway: 8 + Math.random() * 26 };
        });
      } else for (const b of bits) b.y = Math.random() * h;
      sync();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => ((seen = e.isIntersecting), sync()), { rootMargin: '120px 0px' });
    io.observe(cv);
    // with motion off nothing repaints by itself, so follow the scroll
    if (still) addEventListener('scroll', sync, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      removeEventListener('scroll', sync);
    };
  }, []);

  return <canvas ref={ref} className="confetti" aria-hidden />;
}
