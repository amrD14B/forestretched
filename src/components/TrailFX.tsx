import { useEffect, useRef } from 'react';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
}

/**
 * Cursor trail layer. Reads <html data-trail="..."> (set from the equipped loot
 * item) and draws that trail. Does nothing when no trail is equipped, on touch
 * devices, with reduced motion, or when Screen FX is off.
 */
export function TrailFX() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canvas || !fine || reduce) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const root = document.documentElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const sparks: Spark[] = [];
    const path: Array<{ x: number; y: number }> = [];
    let lx = -1;
    let ly = -1;
    let accent = '#ff5a1f';
    let accent2 = '#ffc933';
    let raf = 0;
    let lastRead = 0;

    const onMove = (e: PointerEvent) => {
      const kind = root.getAttribute('data-trail');
      if (!kind) return;
      const dx = lx < 0 ? 0 : e.clientX - lx;
      const dy = ly < 0 ? 0 : e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      path.push({ x: lx, y: ly });
      if (path.length > 22) path.shift();
      const speed = Math.min(1, Math.hypot(dx, dy) / 30);
      const n = kind === 'comet-tail' ? 0 : 1 + Math.floor(speed * 2);
      for (let i = 0; i < n; i += 1) {
        sparks.push({
          x: lx,
          y: ly,
          vx: (Math.random() - 0.5) * 1.2 - dx * 0.03,
          vy: (kind === 'ember-sparks' ? -0.6 - Math.random() : (Math.random() - 0.5) * 1.2) - dy * 0.03,
          life: 0,
          max: kind === 'shadow-smoke' ? 60 + Math.random() * 30 : 26 + Math.random() * 20,
          size: kind === 'shadow-smoke' ? 6 + Math.random() * 8 : 2 + Math.random() * 3,
        });
      }
      if (sparks.length > 180) sparks.splice(0, sparks.length - 180);
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const kind = root.getAttribute('data-trail');
      ctx.clearRect(0, 0, w, h);
      if (!kind || root.getAttribute('data-fx') === 'off' || document.hidden) {
        sparks.length = 0;
        path.length = 0;
        return;
      }
      if (now - lastRead > 1000) {
        const cs = getComputedStyle(root);
        accent = cs.getPropertyValue('--accent').trim() || accent;
        accent2 = cs.getPropertyValue('--accent-secondary').trim() || accent2;
        lastRead = now;
      }

      if (kind === 'comet-tail' && path.length > 1) {
        ctx.lineCap = 'round';
        for (let i = 1; i < path.length; i += 1) {
          const k = i / path.length;
          ctx.strokeStyle = accent2;
          ctx.globalAlpha = k * 0.85;
          ctx.lineWidth = 1 + k * 6;
          ctx.shadowColor = accent;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(path[i - 1].x, path[i - 1].y);
          ctx.lineTo(path[i].x, path[i].y);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        // path fades when the pointer stops
        if (path.length > 0 && Math.random() < 0.5) path.shift();
      }

      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.life += 1;
        if (s.life >= s.max) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx;
        s.y += s.vy;
        const k = 1 - s.life / s.max;
        if (kind === 'shadow-smoke') {
          s.vy -= 0.01;
          ctx.globalAlpha = k * 0.35;
          ctx.fillStyle = '#05030a';
          ctx.shadowColor = '#b46bff';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * (1.4 - k * 0.6), 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'pixel-glitch') {
          ctx.globalAlpha = k;
          ctx.shadowBlur = 0;
          ctx.fillStyle = Math.random() < 0.15 ? '#ffffff' : i % 2 ? accent : accent2;
          const q = Math.round(s.size) * 2;
          ctx.fillRect(Math.round(s.x / 4) * 4, Math.round(s.y / 4) * 4, q, q);
        } else {
          ctx.globalAlpha = k;
          ctx.fillStyle = k > 0.5 ? accent2 : accent;
          ctx.shadowColor = accent;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * k, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };
    raf = requestAnimationFrame(frame);

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} className="trail-fx" aria-hidden="true" />;
}
