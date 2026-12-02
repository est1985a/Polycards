import { useEffect, useRef } from 'react';
import { themes } from '../themes';
import { reduceMotionOn } from '../lib/settings';

// Falling low-poly snow on the gacha screen while a snowy event runs (eventSnow() in gacha.js,
// Christmas 2026). Decoration only: a canvas over the visible screen (position: fixed), never
// taking taps (pointer-events: none), below the header (z 25) and every pop-up (z 30 / 40).
// Nothing at all with reduce motion (the device setting or カードの動きを減らす).
//
// TO REMOVE: delete this file and the one {eventSnow(status) && <SnowOverlay />} line in
// GachaScreen.jsx (optionally also `snow: true` and eventSnow() in src/lib/gacha.js).

// Colors come from the Midnight theme (the same in every theme), blended here because a canvas
// can't use CSS color-mix().
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function blend(a, b, amountOfB) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const ch = (x, y) => Math.round(x + (y - x) * amountOfB).toString(16).padStart(2, '0');
  return '#' + ch(r1, r2) + ch(g1, g2) + ch(b1, b2);
}
const MID = themes.midnight;
const FLAKE_FILL = MID.colors.text; // near white
const FLAKE_FACET = blend(MID.colors.text, MID.levels[2], 0.4); // pale blue-grey facet
// Thin outline so flakes still show on light themes (Snow, Lagoon …).
const FLAKE_EDGE = blend(blend(MID.colors.text, MID.levels[2], 0.55), MID.colors.bg, 0.3);

// About 40 flakes on large screens, fewer on small ones (school iPads).
function flakeCount(width) {
  if (width >= 900) return 40;
  if (width >= 600) return 32;
  return 24;
}

function newFlake(width, height, anywhere) {
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -10 - Math.random() * 40,
    r: 3 + Math.random() * 4, // radius 3–7 px
    speed: 20 + Math.random() * 25, // px per second
    swayAmp: 6 + Math.random() * 14,
    swayFreq: 0.4 + Math.random() * 0.6,
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.8, // radians per second
    facet: Math.floor(Math.random() * 6),
    alpha: 0.75 + Math.random() * 0.2,
  };
}

function drawFlake(ctx, f, x) {
  ctx.save();
  ctx.globalAlpha = f.alpha;
  ctx.translate(x, f.y);
  ctx.rotate(f.angle);
  const pts = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i;
    pts.push([Math.cos(a) * f.r, Math.sin(a) * f.r]);
  }
  for (let i = 0; i < 6; i += 1) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % 6];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fillStyle = i === f.facet ? FLAKE_FACET : FLAKE_FILL;
    ctx.fill();
  }
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.lineWidth = 1;
  ctx.strokeStyle = FLAKE_EDGE;
  ctx.stroke();
  ctx.restore();
}

export default function SnowOverlay() {
  const canvasRef = useRef(null);
  const off = reduceMotionOn();

  useEffect(() => {
    if (off) return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let flakes = [];
    let frame = 0;
    let last = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = flakeCount(width);
      if (flakes.length > count) flakes = flakes.slice(0, count);
      while (flakes.length < count) flakes.push(newFlake(width, height, true));
    };

    const tick = (time) => {
      const dt = last ? Math.min((time - last) / 1000, 0.1) : 0;
      last = time;
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.speed * dt;
        f.angle += f.spin * dt;
        f.phase += f.swayFreq * dt * Math.PI * 2;
        if (f.y - f.r > height) flakes[i] = newFlake(width, height, false);
        drawFlake(ctx, flakes[i], flakes[i].x + Math.sin(flakes[i].phase) * flakes[i].swayAmp);
      }
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    resize();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden) start();

    return () => {
      stop();
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [off]);

  if (off) return null;
  return (
    <canvas
      ref={canvasRef}
      data-snow=""
      aria-hidden="true"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}
    />
  );
}
