import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  s: number;
}

/** Perspective grid floor + drifting particles that shy away from the cursor. */
export function LivingBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    let t = 0;
    let raf = 0;
    let mx = -1;
    let my = -1;
    let color = '#ff5a1f';
    let color2 = '#ffc933';
    let lastRead = 0;
    let particles: Particle[] = [];

    const seed = () => {
      const count = Math.round(Math.min(90, (w * h) / 22000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.15,
        vy: -0.1 - Math.random() * 0.35,
        s: 1.5 + Math.random() * 2.5,
      }));
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };
    resize();

    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      color = cs.getPropertyValue('--accent').trim() || color;
      color2 = cs.getPropertyValue('--accent-secondary').trim() || color2;
    };
    readColors();

    const onMove = (e: PointerEvent) => {
      mx = e.clientX;
      my = e.clientY;
    };

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const off = document.documentElement.getAttribute('data-fx') === 'off';
      if (document.hidden || off) {
        ctx.clearRect(0, 0, w, h);
        return;
      }
      if (now - lastRead > 1000) {
        readColors();
        lastRead = now;
      }
      t += 1;
      ctx.clearRect(0, 0, w, h);

      // perspective floor
      const horizon = h * 0.64;
      const vpx = w / 2 + ((mx < 0 ? w / 2 : mx) - w / 2) * 0.22;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      for (let i = -14; i <= 14; i += 1) {
        ctx.globalAlpha = 0.07 + 0.05 * (1 - Math.abs(i) / 14);
        ctx.beginPath();
        ctx.moveTo(vpx + i * 6, horizon);
        ctx.lineTo(w / 2 + i * (w / 9), h);
        ctx.stroke();
      }
      for (let k = 0; k < 12; k += 1) {
        const p = ((k + t * 0.012) % 12) / 12;
        const y = horizon + (h - horizon) * p * p;
        ctx.globalAlpha = 0.04 + 0.14 * p;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // particles
      for (const p of particles) {
        if (mx >= 0) {
          const dx = p.x - mx;
          const dy = p.y - my;
          const d2 = dx * dx + dy * dy;
          if (d2 < 14000) {
            const f = (1 - d2 / 14000) * 1.6;
            const d = Math.sqrt(d2) || 1;
            p.x += (dx / d) * f;
            p.y += (dy / d) * f;
          }
        }
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -6) {
          p.y = h + 6;
          p.x = Math.random() * w;
        }
        if (p.x < -6) p.x = w + 6;
        if (p.x > w + 6) p.x = -6;
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = p.s > 3 ? color2 : color;
        ctx.fillRect(p.x, p.y, p.s, p.s);
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(draw);

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={ref} className="living-bg" aria-hidden="true" />;
}
