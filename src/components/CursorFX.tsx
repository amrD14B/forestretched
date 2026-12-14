import { useEffect, useRef } from 'react';

const INTERACTIVE = 'a,button,[role="button"],select,label,summary,.surface-card-hover';
const TEXTY = 'input,textarea,[contenteditable="true"]';
const MAGNET = '.btn-primary,.btn-ghost,.nav-item';
const CARD = '.surface-card,.system-frame';
const TILT = '.surface-card-hover';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Cursor-reactive layer. Everything is imperative (no React re-renders on move):
 *  - crosshair dot + lagging ring that morphs over interactive elements
 *  - spotlight that follows the pointer over the page and over each panel
 *  - magnetic pull on buttons / nav, 3D tilt on clickable cards
 *  - square particle burst on click, live coordinate readout
 * Disabled on touch devices, with reduced motion, and by the sidebar "Screen FX" switch.
 */
export function CursorFX() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const coordRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const coord = coordRef.current;
    if (!fine || reduce || !dot || !ring || !coord) return;

    const root = document.documentElement;
    const fxOn = () => root.getAttribute('data-fx') !== 'off';

    let mx = -100;
    let my = -100;
    let rx = -100;
    let ry = -100;
    let raf = 0;
    let lastCard: HTMLElement | null = null;
    let lastTilt: HTMLElement | null = null;
    let lastMagnet: HTMLElement | null = null;

    const syncMode = () => {
      if (fxOn()) root.setAttribute('data-cursor', 'custom');
      else root.removeAttribute('data-cursor');
    };
    syncMode();
    const observer = new MutationObserver(syncMode);
    observer.observe(root, { attributes: true, attributeFilter: ['data-fx'] });

    const resetCard = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
    };
    const resetTilt = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
    };
    const resetMagnet = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.removeProperty('--tx');
      el.style.removeProperty('--ty');
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      mx = e.clientX;
      my = e.clientY;
      ring.classList.remove('is-hidden');
      dot.classList.remove('is-hidden');
      coord.classList.remove('is-hidden');
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      coord.style.transform = `translate3d(${mx + 22}px, ${my + 22}px, 0)`;
      coord.textContent = `X${String(Math.round(mx)).padStart(4, '0')} Y${String(Math.round(my)).padStart(4, '0')}`;

      if (!fxOn()) return;
      root.style.setProperty('--cx', `${mx}px`);
      root.style.setProperty('--cy', `${my}px`);

      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;

      ring.classList.toggle('is-link', !!target.closest(INTERACTIVE));
      const texty = !!target.closest(TEXTY);
      ring.classList.toggle('is-text', texty);
      dot.classList.toggle('is-text', texty);
      coord.classList.toggle('is-text', texty);

      const card = target.closest<HTMLElement>(CARD);
      if (card !== lastCard) resetCard(lastCard);
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${mx - r.left}px`);
        card.style.setProperty('--my', `${my - r.top}px`);
      }
      lastCard = card;

      const tilt = target.closest<HTMLElement>(TILT);
      if (tilt !== lastTilt) resetTilt(lastTilt);
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const px = (mx - r.left) / r.width - 0.5;
        const py = (my - r.top) / r.height - 0.5;
        tilt.style.setProperty('--rx', `${(-py * 7).toFixed(2)}deg`);
        tilt.style.setProperty('--ry', `${(px * 7).toFixed(2)}deg`);
      }
      lastTilt = tilt;

      const mag = target.closest<HTMLElement>(MAGNET);
      if (mag !== lastMagnet) resetMagnet(lastMagnet);
      if (mag) {
        const r = mag.getBoundingClientRect();
        const dx = clamp((mx - (r.left + r.width / 2)) * 0.18, -6, 6);
        const dy = clamp((my - (r.top + r.height / 2)) * 0.28, -4, 4);
        mag.style.setProperty('--tx', `${dx.toFixed(1)}px`);
        mag.style.setProperty('--ty', `${dy.toFixed(1)}px`);
      }
      lastMagnet = mag;
    };

    const onDown = () => ring.classList.add('is-down');
    const onUp = () => ring.classList.remove('is-down');

    const onClick = (e: MouseEvent) => {
      if (!fxOn()) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(TEXTY)) return;
      const colors = ['var(--accent)', 'var(--accent-secondary)'];
      for (let i = 0; i < 8; i += 1) {
        const p = document.createElement('div');
        p.className = 'cursor-particle';
        p.style.left = `${e.clientX}px`;
        p.style.top = `${e.clientY}px`;
        p.style.background = colors[i % 2];
        document.body.appendChild(p);
        const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.5;
        const dist = 26 + Math.random() * 30;
        const anim = p.animate(
          [
            { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
            {
              transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(0) rotate(180deg)`,
              opacity: 0,
            },
          ],
          { duration: 480 + Math.random() * 160, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
        );
        anim.onfinish = () => p.remove();
      }
    };

    const onLeave = () => {
      ring.classList.add('is-hidden');
      dot.classList.add('is-hidden');
      coord.classList.add('is-hidden');
      root.style.removeProperty('--cx');
      root.style.removeProperty('--cy');
      resetCard(lastCard);
      resetTilt(lastTilt);
      resetMagnet(lastMagnet);
      lastCard = lastTilt = lastMagnet = null;
    };

    const loop = () => {
      rx += (mx - rx) * 0.2;
      ry += (my - ry) * 0.2;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('click', onClick);
    document.documentElement.addEventListener('mouseleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('click', onClick);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      root.removeAttribute('data-cursor');
      root.style.removeProperty('--cx');
      root.style.removeProperty('--cy');
      onLeave();
    };
  }, []);

  return (
    <>
      <div ref={ringRef} className="cursor-ring is-hidden" aria-hidden="true" />
      <div ref={dotRef} className="cursor-dot is-hidden" aria-hidden="true" />
      <div ref={coordRef} className="cursor-coord is-hidden" aria-hidden="true" />
    </>
  );
}
