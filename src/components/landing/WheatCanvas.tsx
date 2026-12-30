import React, { useEffect, useRef } from 'react';

/**
 * The hero subject: one ear of wheat, drawn live on a 2D canvas.
 *
 * - On load the grains fly in on the wind and lock onto the stem.
 * - At rest the ear sways and leans gently towards the pointer.
 * - As the hero scrolls away the grains lift off again, tip first.
 *
 * Grains are shaded once into small sprites, so a frame is ~100 drawImage calls
 * and thin strokes. The loop stops while the canvas is off screen or the tab is
 * hidden, and `prefers-reduced-motion` gets a single still frame.
 */

const ROWS = 12;
const INTRO_MS = 1900;

type Side = -1 | 0 | 1;

interface Grain {
  row: number;
  side: Side;
  t: number;
  delay: number;
  fromX: number;
  fromY: number;
  spin: number;
  drift: number;
  size: number;
  awn: number;
  awnBend: number;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (v: number) => 1 - Math.pow(1 - v, 3);

/** Small deterministic PRNG: the ear looks the same on every visit. */
const makeRandom = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Husk outline, pointing up, base at (0,0), tip at (0,-len). */
function huskPath(ctx: CanvasRenderingContext2D, len: number, w: number) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-w * 0.62, -len * 0.08, -w * 0.66, -len * 0.55, -w * 0.1, -len * 0.97);
  ctx.quadraticCurveTo(0, -len * 1.02, w * 0.1, -len * 0.97);
  ctx.bezierCurveTo(w * 0.66, -len * 0.55, w * 0.62, -len * 0.08, 0, 0);
  ctx.closePath();
}

/** Light comes from the right: left grains sit in amber shade, right ones catch the sun. */
function makeGrainSprite(side: Side, len: number, w: number, random: () => number) {
  const pad = w * 0.35;
  const c = makeCanvas(w * 1.4 + pad * 2, len * 1.08 + pad * 2);
  const ctx = c.getContext('2d')!;
  ctx.translate(c.width / 2, c.height - pad);

  const lit = side === 1 ? 1 : side === 0 ? 0.6 : 0.12;

  huskPath(ctx, len, w);
  const body = ctx.createLinearGradient(-w * 0.55, 0, w * 0.55, -len * 0.15);
  body.addColorStop(0, side === -1 ? '#8a4f07' : '#a3640a');
  body.addColorStop(0.32, side === -1 ? '#bb7a10' : '#d1920f');
  body.addColorStop(0.62, side === -1 ? '#dca22a' : '#f0b92f');
  body.addColorStop(0.84, side === -1 ? '#f2c65a' : '#ffe38a');
  body.addColorStop(1, side === -1 ? '#c98f22' : '#fff4c9');
  ctx.fillStyle = body;
  ctx.fill();

  ctx.save();
  huskPath(ctx, len, w);
  ctx.clip();

  // Shade at the base, where the husks tuck under each other.
  const base = ctx.createLinearGradient(0, 0, 0, -len);
  base.addColorStop(0, 'rgba(74, 58, 6, 0.8)');
  base.addColorStop(0.3, 'rgba(120, 84, 8, 0.32)');
  base.addColorStop(0.6, 'rgba(190, 140, 20, 0)');
  base.addColorStop(1, 'rgba(255, 246, 200, 0.45)');
  ctx.fillStyle = base;
  ctx.fillRect(-w, -len * 1.1, w * 2, len * 1.2);

  // Fibres.
  const fibres = 30;
  for (let i = 0; i < fibres; i++) {
    const u = (i / (fibres - 1)) * 2 - 1;
    const light = i % 2 === 0;
    ctx.beginPath();
    ctx.moveTo(u * w * 0.1, 0);
    ctx.bezierCurveTo(u * w * 0.6, -len * 0.12, u * w * 0.62, -len * 0.56, u * w * 0.06, -len * 0.98);
    ctx.lineWidth = Math.max(0.5, w * (0.008 + random() * 0.012));
    ctx.strokeStyle = light
      ? `rgba(255, 240, 180, ${0.08 + random() * 0.26})`
      : `rgba(98, 58, 4, ${0.1 + random() * 0.24})`;
    ctx.stroke();
  }

  // Keel: the crease that makes a husk read as folded.
  ctx.beginPath();
  ctx.moveTo(-w * 0.02, 0);
  ctx.bezierCurveTo(w * 0.1, -len * 0.3, w * 0.08, -len * 0.65, 0, -len);
  ctx.lineWidth = w * 0.03;
  ctx.strokeStyle = 'rgba(105, 62, 5, 0.45)';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.03, 0);
  ctx.bezierCurveTo(w * 0.15, -len * 0.3, w * 0.12, -len * 0.65, w * 0.01, -len);
  ctx.lineWidth = w * 0.022;
  ctx.strokeStyle = `rgba(255, 248, 210, ${0.35 + lit * 0.4})`;
  ctx.stroke();

  // Soft specular bloom.
  const spec = ctx.createRadialGradient(w * 0.24, -len * 0.55, 0, w * 0.24, -len * 0.55, w * 0.42);
  spec.addColorStop(0, `rgba(255, 252, 228, ${0.15 + lit * 0.5})`);
  spec.addColorStop(1, 'rgba(255, 252, 228, 0)');
  ctx.fillStyle = spec;
  ctx.fillRect(-w, -len * 1.1, w * 2, len * 1.2);
  ctx.restore();

  // Warm edge light.
  if (lit > 0.3) {
    ctx.beginPath();
    ctx.moveTo(w * 0.12, -len * 0.03);
    ctx.bezierCurveTo(w * 0.62, -len * 0.14, w * 0.62, -len * 0.55, w * 0.09, -len * 0.95);
    ctx.lineWidth = w * 0.045;
    ctx.strokeStyle = `rgba(255, 250, 215, ${lit * 0.85})`;
    ctx.stroke();
  }
  return { canvas: c, ax: c.width / 2, ay: c.height - pad };
}

/** Defocus by shrinking then enlarging; unlike ctx.filter this works in every browser. */
function defocus(source: HTMLCanvasElement, amount: number) {
  const small = makeCanvas(source.width / amount, source.height / amount);
  const s = small.getContext('2d')!;
  s.imageSmoothingQuality = 'high';
  s.drawImage(source, 0, 0, small.width, small.height);
  return small;
}

export const WheatCanvas: React.FC<{ className?: string }> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const random = makeRandom(20260);

    const grains: Grain[] = [];
    for (let row = 0; row < ROWS; row++) {
      const t = row / (ROWS - 1);
      ([-1, 1, 0] as Side[]).forEach((side) => {
        const angle = random() * Math.PI * 2;
        const reach = 0.7 + random() * 0.8;
        grains.push({
          row,
          side,
          t,
          delay: t * 0.38 + random() * 0.16,
          fromX: -Math.abs(Math.cos(angle)) * reach - 0.25,
          fromY: Math.sin(angle) * reach * 0.6,
          spin: (random() - 0.5) * 9,
          drift: 0.55 + random() * 0.9,
          size: (0.98 - Math.pow(t, 2.2) * 0.34) * (row === 0 ? 0.86 : 1) * (0.95 + random() * 0.1),
          awn: 1.5 + random() * 0.9 + t * 0.5,
          awnBend: (random() - 0.35) * 0.5,
        });
      });
    }
    const motes = Array.from({ length: 26 }, () => ({
      x: random(),
      y: random(),
      r: 0.6 + random() * 2.2,
      v: 0.012 + random() * 0.03,
      phase: random() * 7,
    }));

    let W = 0;
    let H = 0;
    let L = 0;
    let dpr = 1;
    let stacked = false;
    let sprites: Record<string, ReturnType<typeof makeGrainSprite>> = {};
    let backdrop: HTMLCanvasElement | null = null;
    let raf = 0;
    let onScreen = true;
    let start = 0;
    let lastFrame = 0;
    let pointer = 0;
    let pointerTarget = 0;
    let scatter = 0;

    /** Draws the ear into any context. `intro` and `out` run 0..1. */
    const drawEar = (
      c: CanvasRenderingContext2D,
      baseX: number,
      baseY: number,
      len: number,
      time: number,
      intro: number,
      out: number,
      lean: number
    ) => {
      const wind = Math.sin(time * 0.8) * 0.045 + Math.sin(time * 1.9 + 1) * 0.016;
      const stemLen = len * 2.1;
      const step = len * 0.36;

      // Walk up the stem, bending a little more at every joint.
      const joints: { x: number; y: number; a: number }[] = [];
      let x = baseX;
      let y = baseY;
      let a = lean * 0.3;
      const stemJoints = 9;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, y);
      for (let i = 0; i < stemJoints; i++) {
        a += (lean * 0.5 + wind * 0.5) / stemJoints;
        x += Math.sin(a) * (stemLen / stemJoints);
        y -= Math.cos(a) * (stemLen / stemJoints);
        c.lineTo(x, y);
      }
      for (let i = 0; i < ROWS; i++) {
        joints.push({ x, y, a });
        a += (lean * 0.9 + wind * 1.5) / ROWS + Math.sin(time * 1.5 - i * 0.35) * 0.0035;
        x += Math.sin(a) * step;
        y -= Math.cos(a) * step;
        c.lineTo(x, y);
      }
      const stem = c.createLinearGradient(baseX, baseY, joints[ROWS - 1].x, joints[ROWS - 1].y);
      stem.addColorStop(0, '#a9c46a');
      stem.addColorStop(0.35, '#7d9a2c');
      stem.addColorStop(1, '#c08a18');
      c.strokeStyle = stem;
      c.lineWidth = len * 0.075;
      c.globalAlpha = clamp(intro * 2.4);
      c.stroke();
      c.strokeStyle = 'rgba(255, 246, 190, 0.6)';
      c.lineWidth = len * 0.014;
      c.save();
      c.translate(len * 0.026, 0);
      c.stroke();
      c.restore();
      c.globalAlpha = 1;

      const placed = grains.map((g) => {
        const j = joints[g.row];
        const landed = easeOut(clamp((intro - g.delay) / 0.46));
        // The tip lets go first.
        const gone = Math.pow(clamp((out - (1 - g.t) * 0.34) / 0.66), 1.6);
        const spread = g.side * (0.46 - g.t * 0.2);
        const flutter = Math.sin(time * 2.1 + g.row * 0.7 + g.side) * 0.018;
        return {
          g,
          landed,
          gone,
          x:
            j.x +
            Math.cos(j.a) * g.side * len * 0.09 +
            (1 - landed) * g.fromX * W * 0.6 +
            gone * W * 0.55 * g.drift,
          y:
            j.y +
            Math.sin(j.a) * g.side * len * 0.09 +
            (g.side === 0 ? step * 0.45 : 0) +
            (1 - landed) * g.fromY * H * 0.6 -
            gone * H * (0.18 + g.drift * 0.3) +
            Math.sin(gone * 5 + g.row) * gone * 30,
          a: j.a + spread + flutter + (1 - landed) * g.spin + gone * g.spin * 0.7,
          alpha: clamp(landed * 1.8) * (1 - clamp((gone - 0.7) / 0.3)),
          size: g.size,
        };
      });

      // Awns behind the husks.
      for (const p of placed) {
        const { g } = p;
        const settled = clamp((p.landed - 0.7) / 0.3) * (1 - clamp(p.gone * 5));
        if (settled <= 0) continue;
        const glen = len * p.size;
        const tx = p.x + Math.sin(p.a) * glen * 0.95;
        const ty = p.y - Math.cos(p.a) * glen * 0.95;
        const outA = p.a + g.side * 0.05 + g.awnBend * 0.4 + wind * 1.6;
        const al = glen * g.awn * settled;
        const cx = tx + Math.sin(p.a) * al * 0.5;
        const cy = ty - Math.cos(p.a) * al * 0.5;
        const ex = tx + Math.sin(outA) * al;
        const ey = ty - Math.cos(outA) * al;
        const grad = c.createLinearGradient(tx, ty, ex, ey);
        const warm = g.side === 1;
        grad.addColorStop(0, warm ? 'rgba(240, 190, 60, 0.95)' : 'rgba(176, 120, 16, 0.95)');
        grad.addColorStop(0.55, warm ? 'rgba(255, 236, 160, 0.9)' : 'rgba(222, 172, 58, 0.8)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        c.strokeStyle = grad;
        c.lineWidth = Math.max(0.8, len * 0.017);
        c.beginPath();
        c.moveTo(tx, ty);
        c.quadraticCurveTo(cx, cy, ex, ey);
        c.stroke();
      }

      // Husks from the tip down, so every row overlaps the one above it.
      for (let row = ROWS - 1; row >= 0; row--) {
        for (const p of placed) {
          if (p.g.row !== row || p.alpha <= 0.01) continue;
          const s = sprites[String(p.g.side)];
          const k = (len / L) * p.size;
          c.save();
          c.globalAlpha = p.alpha;
          c.translate(p.x, p.y);
          c.rotate(p.a);
          c.scale(k / dpr, k / dpr);
          c.drawImage(s.canvas, -s.ax, -s.ay);
          c.restore();
        }
      }
    };

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      W = rect.width;
      H = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, W < 700 ? 2 : 1.75);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      // Phones stack the copy under the ear, so there it has to finish higher up.
      stacked = window.innerWidth < 1024;
      L = Math.min(H * (stacked ? 0.158 : 0.182), W * 0.3);
      const spriteRandom = makeRandom(77);
      sprites = {
        '-1': makeGrainSprite(-1, L * dpr, L * 0.46 * dpr, spriteRandom),
        '0': makeGrainSprite(0, L * dpr, L * 0.46 * dpr, spriteRandom),
        '1': makeGrainSprite(1, L * dpr, L * 0.46 * dpr, spriteRandom),
      };

      // Out-of-focus ears behind the subject: painted once, then only nudged.
      const far = makeCanvas(W, H);
      const f = far.getContext('2d')!;
      drawEar(f, W * 0.3, H * 1.24, L * 0.66, 2, 1, 0, -0.16);
      drawEar(f, W * 0.74, H * 1.3, L * 0.7, 5, 1, 0, 0.26);
      backdrop = defocus(far, 15);
    };

    const paint = (time: number, intro: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (backdrop) {
        ctx.globalAlpha = 0.5 * clamp(intro * 1.6) * (1 - scatter);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(backdrop, Math.sin(time * 0.5) * 9 - pointer * 16, 0, W, H);
        ctx.globalAlpha = 1;
      }

      drawEar(ctx, W * (stacked ? 0.47 : 0.45), H * (stacked ? 1.2 : 1.36), L, time, intro, scatter, 0.13 + pointer * 0.09);

      for (const m of motes) {
        const mx = ((m.x + time * m.v) % 1.1) * W - W * 0.05;
        const my = (m.y + Math.sin(time * 0.5 + m.phase) * 0.03) * H;
        ctx.globalAlpha = 0.5 * clamp(intro);
        ctx.fillStyle = m.phase > 4 ? '#fff0a8' : '#ffffff';
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const frame = (now: number) => {
      raf = 0;
      if (!start) start = now;
      // Don't fast-forward through time spent hidden.
      if (lastFrame && now - lastFrame > 250) start += now - lastFrame - 16;
      lastFrame = now;
      pointer += (pointerTarget - pointer) * 0.05;
      const elapsed = now - start;
      paint(elapsed / 1000, clamp(elapsed / INTRO_MS));
      if (onScreen && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!reduced && !raf && onScreen && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const onScroll = () => {
      const rect = canvas.getBoundingClientRect();
      scatter = clamp((-rect.top - H * 0.12) / (H * 0.62));
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') pointerTarget = (e.clientX / window.innerWidth) * 2 - 1;
    };

    layout();
    if (reduced) paint(0, 1);

    const resize = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect();
      if (Math.abs(rect.width - W) < 1 && Math.abs(rect.height - H) < 1) return;
      layout();
      if (reduced) paint(0, 1);
    });
    resize.observe(canvas);
    const visible = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      wake();
    });
    visible.observe(canvas);

    if (!reduced) {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('pointermove', onPointer, { passive: true });
      document.addEventListener('visibilitychange', wake);
    }
    onScroll();
    wake();

    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      visible.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={`pointer-events-none ${className}`} />;
};
