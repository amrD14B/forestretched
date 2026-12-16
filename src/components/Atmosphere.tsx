import { useEffect, useRef } from 'react';

/**
 * Full-screen GLSL energy field that lives behind the UI.
 *  - Colour follows the active theme accent.
 *  - Sky tint follows the REAL local time (dawn / day / dusk / night).
 *  - Streak health changes the weather: a live streak is calm and clear, a
 *    dead streak brews a storm with lightning flashes.
 * Sets <html data-phase="dawn|day|dusk|night"> so the rest of the UI can react.
 * Skipped entirely for reduced motion, the Screen FX switch, or no WebGL.
 */

type Phase = 'dawn' | 'day' | 'dusk' | 'night';

const PHASE_TINT: Record<Phase, [number, number, number]> = {
  dawn: [1.0, 0.72, 0.38],
  day: [0.55, 0.8, 1.0],
  dusk: [1.0, 0.38, 0.22],
  night: [0.32, 0.3, 0.7],
};

function phaseForHour(h: number): Phase {
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

function hexToRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
uniform vec2 res;
uniform float time;
uniform vec3 accent;
uniform vec3 sky;
uniform float storm;
uniform vec2 mouse;
uniform float flash;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.02 + 7.3; a *= 0.5; }
  return v;
}

void main(){
  vec2 uv = gl_FragCoord.xy / res.xy;
  vec2 p = (gl_FragCoord.xy - 0.5 * res.xy) / res.y;
  float t = time * (0.05 + storm * 0.09);

  // domain-warped flowing energy
  vec2 q = vec2(fbm(p * 1.6 + t), fbm(p * 1.6 - t + 4.0));
  vec2 r = vec2(fbm(p * 2.4 + q * 2.0 + t * 1.3), fbm(p * 2.4 + q * 2.0 - t));
  float f = fbm(p * 1.8 + r * 2.2);

  // rising fog bank from the bottom
  float fog = smoothstep(0.65, 0.0, uv.y) * (0.35 + 0.65 * fbm(vec2(p.x * 2.0 + t * 2.0, p.y * 3.0 - t)));

  // cursor heat
  float md = length(uv - mouse);
  float heat = smoothstep(0.35, 0.0, md) * 0.35;

  vec3 col = vec3(0.0);
  col += accent * pow(f, 2.6) * 0.9;
  col += sky * fog * 0.35;
  col += accent * heat * f;

  // storm: darker, harsher, with lightning
  col *= mix(1.0, 0.7, storm);
  col += vec3(0.7, 0.75, 1.0) * flash * smoothstep(0.2, 1.0, f) * 0.55;

  // vignette
  float v = smoothstep(1.15, 0.25, length(p));
  col *= v;
  gl_FragColor = vec4(col, 1.0);
}`;

export function Atmosphere() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const setPhase = () => root.setAttribute('data-phase', phaseForHour(new Date().getHours()));
    setPhase();
    const phaseTimer = window.setInterval(setPhase, 60_000);

    const canvas = ref.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canvas || reduce) return () => window.clearInterval(phaseTimer);

    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return () => window.clearInterval(phaseTimer);

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return () => window.clearInterval(phaseTimer);
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return () => window.clearInterval(phaseTimer);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const u = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = u('res');
    const uTime = u('time');
    const uAccent = u('accent');
    const uSky = u('sky');
    const uStorm = u('storm');
    const uMouse = u('mouse');
    const uFlash = u('flash');

    // render at reduced resolution: it is a soft background, so this is free speed
    const SCALE = 0.5;
    const resize = () => {
      canvas.width = Math.max(2, Math.floor(window.innerWidth * SCALE));
      canvas.height = Math.max(2, Math.floor(window.innerHeight * SCALE));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    let mx = 0.5;
    let my = 0.5;
    const onMove = (e: PointerEvent) => {
      mx = e.clientX / window.innerWidth;
      my = 1 - e.clientY / window.innerHeight;
    };

    let accent: [number, number, number] = [1, 0.35, 0.12];
    let sky: [number, number, number] = PHASE_TINT.night;
    let stormTarget = 0;
    let storm = 0;
    let flash = 0;
    let nextFlash = 0;
    let lastRead = 0;
    let raf = 0;
    let running = true;
    const t0 = performance.now();

    const readState = () => {
      const cs = getComputedStyle(root);
      accent = hexToRgb(cs.getPropertyValue('--accent'), accent);
      sky = PHASE_TINT[(root.getAttribute('data-phase') as Phase) ?? 'night'] ?? sky;
      const streak = Number(root.getAttribute('data-streak') ?? '1');
      stormTarget = streak <= 0 ? 1 : 0;
    };
    readState();

    const frame = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (root.getAttribute('data-fx') === 'off' || document.hidden) return;
      if (now - lastRead > 1000) {
        readState();
        lastRead = now;
      }
      storm += (stormTarget - storm) * 0.02;
      flash *= 0.9;
      if (storm > 0.5 && now > nextFlash) {
        flash = 1;
        nextFlash = now + 3000 + Math.random() * 7000;
      }
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - t0) / 1000);
      gl.uniform3f(uAccent, accent[0], accent[1], accent[2]);
      gl.uniform3f(uSky, sky[0], sky[1], sky[2]);
      gl.uniform1f(uStorm, storm);
      gl.uniform2f(uMouse, mx, my);
      gl.uniform1f(uFlash, flash);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(frame);

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.clearInterval(phaseTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={ref} className="atmosphere-bg" aria-hidden="true" />;
}
