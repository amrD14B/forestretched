import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { HALL_PALETTES, RARITY_COLOR, type Shadow } from '../utils/game';

interface ThroneSceneProps {
  shadows: Shadow[];
  hallId: string;
  bloom: number;
  level: number;
  crownLit: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

/** Chromatic aberration + film grain + vignette + faint scanlines, applied after bloom. */
const FilmShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    time: { value: 0 },
    amount: { value: 1.0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform float amount;
    varying vec2 vUv;
    float rand(vec2 co){ return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5;
      float d = dot(c, c);
      vec2 off = c * d * 0.035 * amount;
      float r = texture2D(tDiffuse, vUv + off).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - off).b;
      vec3 col = vec3(r, g, b);
      col += (rand(vUv * 900.0 + time) - 0.5) * 0.05;
      col *= 1.0 - smoothstep(0.1, 0.62, d) * 0.85;
      col *= 0.97 + 0.03 * sin(vUv.y * 900.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

function makeShadowFigure(s: Shadow): THREE.Group {
  const g = new THREE.Group();
  const color = new THREE.Color(RARITY_COLOR[s.rarity]);
  const scale = 0.85 + s.rarityIdx * 0.12;
  const dark = new THREE.MeshStandardMaterial({
    color: 0x07050b,
    roughness: 0.55,
    metalness: 0.5,
    emissive: color.clone().multiplyScalar(0.06),
  });

  const body = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.15, 7), dark);
  body.position.y = 0.6;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), dark);
  head.position.y = 1.32;
  g.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color });
  const eyeGeo = new THREE.SphereGeometry(0.035, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.07, 1.34, 0.16);
  eyeR.position.set(0.07, 1.34, 0.16);
  g.add(eyeL, eyeR);

  if (s.rarityIdx >= 2) {
    const spikeGeo = new THREE.ConeGeometry(0.08, 0.35, 5);
    const sl = new THREE.Mesh(spikeGeo, dark);
    const sr = new THREE.Mesh(spikeGeo, dark);
    sl.position.set(-0.3, 1.05, 0);
    sr.position.set(0.3, 1.05, 0);
    sl.rotation.z = 0.8;
    sr.rotation.z = -0.8;
    g.add(sl, sr);
  }
  if (s.rarityIdx >= 3) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 1.1, 0.035),
      new THREE.MeshBasicMaterial({ color }),
    );
    blade.position.set(0.42, 0.75, 0.05);
    blade.rotation.z = -0.12;
    g.add(blade);
  }
  if (s.rarityIdx >= 4) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.015, 6, 32),
      new THREE.MeshBasicMaterial({ color }),
    );
    halo.position.y = 1.72;
    halo.rotation.x = Math.PI / 2;
    halo.userData.spin = true;
    g.add(halo);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.5, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  ring.userData.ring = true;
  g.add(ring);

  g.scale.setScalar(scale);
  g.userData = { shadowId: s.id, eyes: [eyeMat], ring, baseScale: scale };
  return g;
}

export function ThroneScene({ shadows, hallId, bloom, level, crownLit, selectedId, onSelect }: ThroneSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<string | null>(selectedId);
  const onSelectRef = useRef(onSelect);
  const [failed, setFailed] = useState(false);
  selectedRef.current = selectedId;
  onSelectRef.current = onSelect;

  const shadowKey = shadows.map((s) => `${s.id}:${s.rarityIdx}`).join('|');

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const pal = HALL_PALETTES[hallId] ?? HALL_PALETTES['ember-hall'];
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    } catch {
      setFailed(true);
      return;
    }
    setFailed(false);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(pal.bg, 1);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(pal.fog, 0.055);
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 80);
    camera.position.set(0, 3.4, 10);

    /* ----- lights ----- */
    scene.add(new THREE.AmbientLight(0x30284a, 0.55));
    const key = new THREE.DirectionalLight(pal.key, 1.1);
    key.position.set(-4, 8, 6);
    scene.add(key);
    const rim = new THREE.PointLight(pal.rim, 60, 26, 1.6);
    rim.position.set(0, 4.2, -8.5);
    scene.add(rim);
    const under = new THREE.PointLight(pal.accent, 14, 14, 1.8);
    under.position.set(0, 0.6, -4);
    scene.add(under);

    /* ----- floor ----- */
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(22, 64),
      new THREE.MeshStandardMaterial({ color: 0x08060c, roughness: 0.35, metalness: 0.75 }),
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    for (let i = 1; i <= 5; i += 1) {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(i * 2.2, i * 2.2 + 0.025, 96),
        new THREE.MeshBasicMaterial({ color: pal.rim, transparent: true, opacity: 0.22 - i * 0.03 }),
      );
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.01;
      scene.add(r);
    }

    /* ----- throne ----- */
    const throne = new THREE.Group();
    throne.position.set(0, 0, -7.5);
    const stone = new THREE.MeshStandardMaterial({ color: 0x0b0810, roughness: 0.5, metalness: 0.6 });
    const edgeMat = new THREE.LineBasicMaterial({ color: pal.accent });
    const addEdged = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, stone);
      m.position.set(x, y, z);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      e.position.copy(m.position);
      throne.add(m, e);
    };
    addEdged(new THREE.CylinderGeometry(3.4, 3.8, 0.35, 8), 0, 0.18, 0);
    addEdged(new THREE.CylinderGeometry(2.5, 2.9, 0.35, 8), 0, 0.52, 0);
    addEdged(new THREE.CylinderGeometry(1.6, 2.0, 0.35, 8), 0, 0.86, 0);
    addEdged(new THREE.BoxGeometry(1.7, 0.18, 1.4), 0, 1.12, 0);
    addEdged(new THREE.BoxGeometry(1.7, 3.4, 0.28), 0, 2.9, -0.7);
    for (let i = -3; i <= 3; i += 1) {
      const h = 2.2 + (3 - Math.abs(i)) * 0.75;
      addEdged(new THREE.ConeGeometry(0.2, h, 4), i * 0.62, 4.6 + h / 2 - 0.4, -0.75);
    }
    scene.add(throne);

    /* ----- monarch ----- */
    const monarch = new THREE.Group();
    monarch.position.set(0, 1.2, -7.4);
    const mScale = 1.7 + Math.min(level, 40) * 0.012;
    const robe = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x050308, roughness: 0.4, metalness: 0.7, emissive: pal.rim, emissiveIntensity: 0.05 }),
    );
    robe.position.y = 0.95;
    monarch.add(robe);
    const mHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), robe.material);
    mHead.position.y = 2.1;
    monarch.add(mHead);
    const mEyeMat = new THREE.MeshBasicMaterial({ color: pal.accent });
    const mEyeGeo = new THREE.BoxGeometry(0.1, 0.03, 0.03);
    const mEyeL = new THREE.Mesh(mEyeGeo, mEyeMat);
    const mEyeR = new THREE.Mesh(mEyeGeo, mEyeMat);
    mEyeL.position.set(-0.1, 2.14, 0.23);
    mEyeR.position.set(0.1, 2.14, 0.23);
    monarch.add(mEyeL, mEyeR);
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, crownLit ? 0.04 : 0.022, 8, 40),
      new THREE.MeshBasicMaterial({ color: crownLit ? 0xffffff : pal.accent }),
    );
    crown.position.y = 2.68;
    crown.rotation.x = Math.PI / 2;
    monarch.add(crown);
    monarch.scale.setScalar(mScale);
    scene.add(monarch);

    /* ----- the army ----- */
    const army = new THREE.Group();
    scene.add(army);
    const figures: THREE.Group[] = [];
    const sorted = [...shadows].sort((a, b) => b.power - a.power).slice(0, 48);
    const rowCaps = [7, 11, 15, 15];
    let placed = 0;
    for (let row = 0; row < rowCaps.length && placed < sorted.length; row += 1) {
      const count = Math.min(rowCaps[row], sorted.length - placed);
      const radius = 3.0 + row * 1.9;
      const spread = Math.min(Math.PI * 1.05, 0.5 + count * 0.26);
      for (let i = 0; i < count; i += 1) {
        const a = count === 1 ? 0 : -spread / 2 + (spread * i) / (count - 1);
        const fig = makeShadowFigure(sorted[placed]);
        fig.position.set(Math.sin(a) * radius * 1.25, 0, 1.2 - Math.cos(a) * radius * 0.55 + row * 0.2);
        fig.rotation.y = -a * 0.6;
        fig.userData.phase = Math.random() * Math.PI * 2;
        fig.userData.baseY = 0;
        army.add(fig);
        figures.push(fig);
        placed += 1;
      }
    }

    /* ----- rising embers ----- */
    const EMBERS = 360;
    const ePos = new Float32Array(EMBERS * 3);
    const eSpd = new Float32Array(EMBERS);
    for (let i = 0; i < EMBERS; i += 1) {
      ePos[i * 3] = (Math.random() - 0.5) * 26;
      ePos[i * 3 + 1] = Math.random() * 9;
      ePos[i * 3 + 2] = -10 + Math.random() * 18;
      eSpd[i] = 0.2 + Math.random() * 0.7;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    const embers = new THREE.Points(
      eGeo,
      new THREE.PointsMaterial({
        color: pal.accent,
        size: 0.06,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    scene.add(embers);

    /* ----- post-processing ----- */
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let filmPass: ShaderPass | null = null;
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85 * bloom, 0.65, 0.22);
      composer.addPass(bloomPass);
      filmPass = new ShaderPass(FilmShader);
      composer.addPass(filmPass);
      composer.addPass(new OutputPass());
    } catch {
      composer = null;
    }

    /* ----- sizing ----- */
    const resize = () => {
      const w = Math.max(2, mount.clientWidth);
      const h = Math.max(2, mount.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (composer) composer.setSize(w, h);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    /* ----- interaction ----- */
    const pointer = new THREE.Vector2(0, 0);
    const target = new THREE.Vector2(0, 0);
    const raycaster = new THREE.Raycaster();
    const onMove = (e: PointerEvent) => {
      const rect = mount.getBoundingClientRect();
      target.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    };
    let downX = 0;
    let downY = 0;
    const onDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = mount.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -(((e.clientY - rect.top) / rect.height) * 2 - 1),
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(figures, true);
      if (hits.length) {
        let o: THREE.Object3D | null = hits[0].object;
        while (o && !o.userData.shadowId) o = o.parent;
        if (o) {
          onSelectRef.current(o.userData.shadowId as string);
          return;
        }
      }
      onSelectRef.current(null);
    };
    mount.addEventListener('pointermove', onMove);
    mount.addEventListener('pointerdown', onDown);
    mount.addEventListener('pointerup', onUp);

    /* ----- loop ----- */
    let raf = 0;
    let running = true;
    const clock = new THREE.Clock();
    const tick = () => {
      if (!running) return;
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      const t = clock.getElapsedTime();
      const motion = reduce ? 0.15 : 1;

      pointer.lerp(target, 0.04);
      const orbit = Math.sin(t * 0.12) * 0.35 * motion;
      camera.position.x = pointer.x * 2.6 + orbit * 4;
      camera.position.y = 3.3 + pointer.y * 0.8 + Math.sin(t * 0.3) * 0.12 * motion;
      camera.lookAt(0, 1.9, -3.2);

      const sel = selectedRef.current;
      for (const f of figures) {
        const ph = f.userData.phase as number;
        const base = f.userData.baseScale as number;
        const isSel = f.userData.shadowId === sel;
        f.position.y = Math.sin(t * 1.4 + ph) * 0.05 * motion + (isSel ? 0.25 : 0);
        f.rotation.z = Math.sin(t * 0.8 + ph) * 0.025 * motion;
        const s = base * (isSel ? 1.22 : 1);
        f.scale.x += (s - f.scale.x) * 0.15;
        f.scale.y += (s - f.scale.y) * 0.15;
        f.scale.z += (s - f.scale.z) * 0.15;
        const ring = f.userData.ring as THREE.Mesh;
        (ring.material as THREE.MeshBasicMaterial).opacity = isSel ? 0.95 : 0.4 + Math.sin(t * 2 + ph) * 0.15;
        f.children.forEach((c) => {
          if (c.userData.spin) c.rotation.z = t * 1.5;
        });
      }

      crown.rotation.z = t * 0.6;
      monarch.position.y = 1.2 + Math.sin(t * 0.9) * 0.06 * motion;
      mEyeMat.color.setHex(pal.accent).multiplyScalar(0.8 + Math.sin(t * 2.2) * 0.4);
      rim.intensity = 55 + Math.sin(t * 1.3) * 8 * motion;

      const p = eGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < EMBERS; i += 1) {
        let y = p.getY(i) + eSpd[i] * 0.012 * motion;
        if (y > 9) y = 0;
        p.setY(i, y);
        p.setX(i, p.getX(i) + Math.sin(t + i) * 0.0015 * motion);
      }
      p.needsUpdate = true;

      if (filmPass) filmPass.uniforms.time.value = t;
      if (composer) composer.render();
      else renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      mount.removeEventListener('pointermove', onMove);
      mount.removeEventListener('pointerdown', onDown);
      mount.removeEventListener('pointerup', onUp);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else if (mat) mat.dispose();
      });
      if (composer) composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
    // The scene is rebuilt when the army, hall, bloom or crown change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shadowKey, hallId, bloom, crownLit, level]);

  if (failed) {
    return (
      <div className="throne-fallback">
        <p className="ticker">WebGL is unavailable, so the 3D throne room can&apos;t render here.</p>
        <p className="ticker">Your army is still listed below.</p>
      </div>
    );
  }
  return <div ref={mountRef} className="throne-canvas" aria-label="3D shadow army throne room" role="img" />;
}
