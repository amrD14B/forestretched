import { useEffect, useRef, useState, type FC, type PointerEvent } from 'react';
import * as THREE from 'three';
import type { PlayerSystemState } from '../types';

interface SystemCore3DProps {
  system: PlayerSystemState;
  auraMode?: 'cyan' | 'violet' | 'emerald' | 'gold';
  compact?: boolean;
  onInspectClick?: () => void;
}

const AURA_PALETTES: Record<string, { primary: string; secondary: string }> = {
  cyan: { primary: '#ff5a1f', secondary: '#ffc933' },
  violet: { primary: '#a78bfa', secondary: '#ec4899' },
  emerald: { primary: '#34d399', secondary: '#38bdf8' },
  gold: { primary: '#f59e0b', secondary: '#f43f5e' },
};

export const SystemCore3D: FC<SystemCore3DProps> = ({
  system,
  auraMode = 'cyan',
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglSupported, setWebglSupported] = useState(true);
  const [inspectIdx, setInspectIdx] = useState(0);
  const [hovered, setHovered] = useState(false);

  const pulseRef = useRef(0);
  const hoveredRef = useRef(false);
  const draggingRef = useRef(false);
  const pointerDownPosRef = useRef({ x: 0, y: 0 });
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const targetRotRef = useRef({ x: 0.25, y: 0 });

  const palette = AURA_PALETTES[auraMode] ?? {
    primary: system.rank.color,
    secondary: system.rank.secondaryColor,
  };

  const telemetryModes = [
    {
      label: 'CORE STATUS',
      value: `LV. ${String(system.level).padStart(2, '0')} · ${system.rank.label}`,
      sub: `${system.rank.className.toUpperCase()} · "${system.equippedTitle.name}"`,
    },
    {
      label: 'XP PROGRESS',
      value: `${system.xpIntoLevel} / ${system.xpForNextLevel} XP`,
      sub: `${system.progressPercent}% to Level ${system.level + 1} · Total ${system.totalXp} XP`,
    },
    {
      label: 'DAILY QUESTS',
      value: `${system.dailyQuestCompletion.completed} / ${system.dailyQuestCompletion.total} CLEARED`,
      sub: `Active Streak: ${system.activeStreakDays}d · Study Streak: ${system.studyStreakDays}d`,
    },
    {
      label: 'ACADEMIC CORE',
      value: `${system.academicCompletion.completedChapters} / ${system.academicCompletion.totalChapters} CHAPTERS`,
      sub: `${system.academicCompletion.percent}% completed across subjects`,
    },
  ];

  const activeTelemetry = telemetryModes[inspectIdx % telemetryModes.length];

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglSupported(false);
      return;
    }

    const width = container.clientWidth || 320;
    const height = container.clientHeight || (compact ? 230 : 280);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 0, 5.1);

    const primaryColor = new THREE.Color(palette.primary);
    const secondaryColor = new THREE.Color(palette.secondary);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambient);

    const light1 = new THREE.PointLight(primaryColor, 3.2, 18);
    light1.position.set(3.2, 2.5, 4);
    scene.add(light1);

    const light2 = new THREE.PointLight(secondaryColor, 2.6, 18);
    light2.position.set(-3.2, -2.2, 3);
    scene.add(light2);

    // Root interactive group
    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    // Inner energy crystal (detail increases with level tier)
    const detailLevel = system.level >= 15 ? 2 : system.level >= 5 ? 1 : 0;
    const innerGeo = new THREE.IcosahedronGeometry(0.92, detailLevel);
    const innerMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      emissive: primaryColor,
      emissiveIntensity: 0.42,
      roughness: 0.22,
      metalness: 0.78,
      flatShading: true,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    coreGroup.add(innerMesh);

    // Outer holographic wireframe cage
    const outerGeo = new THREE.IcosahedronGeometry(1.38, 1);
    const outerMat = new THREE.MeshBasicMaterial({
      color: primaryColor,
      wireframe: true,
      transparent: true,
      opacity: 0.42,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    coreGroup.add(outerMesh);

    // XP Progress Arc Ring
    const xpArcAngle = Math.max(0.18, (Math.max(4, system.progressPercent) / 100) * Math.PI * 2);
    const xpRingGeo = new THREE.TorusGeometry(1.78, 0.045, 16, 80, xpArcAngle);
    const xpRingMat = new THREE.MeshBasicMaterial({
      color: primaryColor,
      transparent: true,
      opacity: 0.92,
    });
    const xpRing = new THREE.Mesh(xpRingGeo, xpRingMat);
    xpRing.rotation.x = Math.PI * 0.36;
    coreGroup.add(xpRing);

    // Background full track ring
    const trackGeo = new THREE.TorusGeometry(1.78, 0.018, 12, 80);
    const trackMat = new THREE.MeshBasicMaterial({
      color: secondaryColor,
      transparent: true,
      opacity: 0.25,
    });
    const trackRing = new THREE.Mesh(trackGeo, trackMat);
    trackRing.rotation.x = Math.PI * 0.36;
    coreGroup.add(trackRing);

    // Secondary tilted gyro ring
    const gyroGeo = new THREE.TorusGeometry(2.06, 0.016, 12, 72);
    const gyroMat = new THREE.MeshBasicMaterial({
      color: secondaryColor,
      transparent: true,
      opacity: 0.45,
    });
    const gyroRing = new THREE.Mesh(gyroGeo, gyroMat);
    gyroRing.rotation.x = -Math.PI * 0.28;
    gyroRing.rotation.y = Math.PI * 0.22;
    coreGroup.add(gyroRing);

    // Holographic particle halo (more particles at higher levels)
    const particleCount = Math.min(260, 90 + system.level * 12);
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 2.0 + Math.random() * 1.35;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: primaryColor,
      size: 0.045,
      transparent: true,
      opacity: 0.72,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || (compact ? 230 : 280);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      const speedMult = hoveredRef.current ? 1.8 : 1.0;

      if (!draggingRef.current) {
        targetRotRef.current.y += 0.0045 * speedMult;
      }

      coreGroup.rotation.y += (targetRotRef.current.y - coreGroup.rotation.y) * 0.1;
      coreGroup.rotation.x += (targetRotRef.current.x - coreGroup.rotation.x) * 0.1;

      innerMesh.rotation.y -= 0.007 * speedMult;
      innerMesh.rotation.z += 0.003;
      gyroRing.rotation.z += 0.008 * speedMult;
      particles.rotation.y = elapsed * 0.09;
      particles.rotation.x = Math.sin(elapsed * 0.3) * 0.08;

      // Click pulse effect
      if (pulseRef.current > 0.01) {
        pulseRef.current *= 0.9;
        const scale = 1 + pulseRef.current * 0.18;
        innerMesh.scale.setScalar(scale);
        innerMat.emissiveIntensity = 0.42 + pulseRef.current * 0.9;
      } else {
        const breathe = 1 + Math.sin(elapsed * 2.1) * 0.03;
        innerMesh.scale.setScalar(breathe);
        innerMat.emissiveIntensity = hoveredRef.current ? 0.65 : 0.42;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObs.disconnect();
      innerGeo.dispose();
      innerMat.dispose();
      outerGeo.dispose();
      outerMat.dispose();
      xpRingGeo.dispose();
      xpRingMat.dispose();
      trackGeo.dispose();
      trackMat.dispose();
      gyroGeo.dispose();
      gyroMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer.dispose();
    };
  }, [system.level, system.progressPercent, palette.primary, palette.secondary, compact]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    targetRotRef.current.y += dx * 0.012;
    targetRotRef.current.x = Math.max(-1.1, Math.min(1.1, targetRotRef.current.x + dy * 0.01));
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const dist = Math.hypot(
      e.clientX - pointerDownPosRef.current.x,
      e.clientY - pointerDownPosRef.current.y,
    );
    // Treat short click as inspect/pulse interaction
    if (dist < 6) {
      pulseRef.current = 1;
      setInspectIdx((i) => (i + 1) % telemetryModes.length);
    }
  };

  return (
    <div className="system-frame rounded-2xl overflow-hidden flex flex-col justify-between">
      <div className="flex items-center justify-between px-4 pt-3.5 text-[10px] font-mono-code uppercase tracking-[0.2em]">
        <span style={{ color: 'var(--accent)' }}>[ 3D SYSTEM CORE ]</span>
        <span style={{ color: 'var(--text-muted)' }}>DRAG TO ROTATE · CLICK TO INSPECT</span>
      </div>

      <div
        className={`relative w-full select-none cursor-grab active:cursor-grabbing ${
          compact ? 'h-[215px]' : 'h-[265px]'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => {
          setHovered(false);
          draggingRef.current = false;
        }}
      >
        {webglSupported ? (
          <div ref={mountRef} className="w-full h-full" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2">
            <svg viewBox="0 0 120 120" className="w-28 h-28">
              <circle cx="60" cy="60" r="48" fill="none" stroke={palette.primary} strokeWidth="2" strokeDasharray="6 4" opacity="0.7" />
              <polygon points="60,18 96,42 84,92 36,92 24,42" fill="none" stroke={palette.secondary} strokeWidth="2" />
              <text x="60" y="66" textAnchor="middle" fill={palette.primary} fontSize="18" fontFamily="monospace" fontWeight="700">
                LV.{system.level}
              </text>
            </svg>
            <p className="text-[11px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
              WebGL unavailable — holographic fallback active
            </p>
          </div>
        )}

        {/* Center-bottom subtle level badge */}
        <div className="pointer-events-none absolute top-2 left-4 flex items-center gap-2">
          <span
            className="text-[11px] font-mono-code font-bold px-2 py-0.5 rounded border backdrop-blur-sm"
            style={{
              borderColor: `${palette.primary}66`,
              backgroundColor: 'rgba(5, 8, 17, 0.65)',
              color: palette.primary,
            }}
          >
            LV.{String(system.level).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* Interactive Telemetry Readout Footer */}
      <button
        type="button"
        onClick={() => {
          pulseRef.current = 1;
          setInspectIdx((i) => (i + 1) % telemetryModes.length);
        }}
        className="w-full text-left px-4 py-3 border-t flex items-center justify-between gap-3 transition hover:bg-white/5"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'rgba(5, 8, 17, 0.35)' }}
      >
        <div className="min-w-0">
          <p className="text-[10px] font-mono-code uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            {activeTelemetry.label}
          </p>
          <p className="font-display text-sm sm:text-base font-semibold truncate">
            {activeTelemetry.value}
          </p>
          <p className="text-[11px] font-mono-code truncate" style={{ color: 'var(--text-muted)' }}>
            {activeTelemetry.sub}
          </p>
        </div>
        <div className="flex gap-1 shrink-0">
          {telemetryModes.map((_, idx) => (
            <span
              key={idx}
              className="w-1.5 h-1.5 rounded-full"
              style={{
                backgroundColor: idx === inspectIdx ? 'var(--accent)' : 'var(--border-subtle)',
              }}
            />
          ))}
        </div>
      </button>
    </div>
  );
};
