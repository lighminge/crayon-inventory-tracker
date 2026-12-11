import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';

const CELEBRATION_COLORS = [
  '#e84a5f',
  '#f58634',
  '#ffe066',
  '#2ecc71',
  '#2f80ed',
  '#8e54e9',
  '#ff7aa2',
  '#1aa6a6'
];

export const triggerCrayonCelebration = (intensity: 'normal' | 'big' = 'normal') => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('crayon_celebrate', { detail: { intensity } }));
};

export default function ThreeCelebrationBurst() {
  const [burstKey, setBurstKey] = useState<number>(0);
  const [intensity, setIntensity] = useState<'normal' | 'big'>('normal');
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleCelebrate = (e: Event) => {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      const custom = e as CustomEvent<{ intensity?: 'normal' | 'big' }>;
      setIntensity(custom.detail?.intensity || 'normal');
      setBurstKey(Date.now());
    };
    window.addEventListener('crayon_celebrate', handleCelebrate);
    return () => window.removeEventListener('crayon_celebrate', handleCelebrate);
  }, []);

  useEffect(() => {
    if (!burstKey || !mountRef.current) return;
    const container = mountRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power'
      });
    } catch {
      setBurstKey(0);
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
    camera.position.set(0, 0, 14);

    scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 8, 10);
    scene.add(dirLight);

    // Reusable geometries for fast confetti + mini crayon + star particles
    const ribbonGeo = new THREE.BoxGeometry(0.32, 0.16, 0.04);
    const crayonGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.65, 8);
    const starGeo = new THREE.OctahedronGeometry(0.18, 0);

    const materials = CELEBRATION_COLORS.map(
      c =>
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(c),
          roughness: 0.35,
          metalness: 0.08,
          transparent: true,
          opacity: 1
        })
    );

    interface Particle {
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      rx: number;
      ry: number;
      rz: number;
    }

    const count = intensity === 'big' ? 88 : 56;
    const particles: Particle[] = [];

    for (let i = 0; i < count; i++) {
      const geo = i % 5 === 0 ? crayonGeo : i % 3 === 0 ? starGeo : ribbonGeo;
      const mat = materials[i % materials.length];
      const mesh = new THREE.Mesh(geo, mat);

      // Launch from two cheerful cannons (bottom-left & bottom-right + center)
      const originChoice = i % 3;
      const startX = originChoice === 0 ? -5.5 : originChoice === 1 ? 5.5 : 0;
      const startY = -5.2;
      mesh.position.set(
        startX + (Math.random() - 0.5) * 1.5,
        startY + (Math.random() - 0.5) * 0.8,
        (Math.random() - 0.5) * 3
      );
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      scene.add(mesh);

      const dirX = originChoice === 0 ? 1 : originChoice === 1 ? -1 : Math.random() > 0.5 ? 1 : -1;
      particles.push({
        mesh,
        vx: dirX * (0.04 + Math.random() * 0.14) + (Math.random() - 0.5) * 0.08,
        vy: 0.22 + Math.random() * 0.2,
        vz: (Math.random() - 0.5) * 0.08,
        rx: (Math.random() - 0.5) * 0.22,
        ry: (Math.random() - 0.5) * 0.24,
        rz: (Math.random() - 0.5) * 0.2
      });
    }

    const DURATION_MS = 2300;
    const startTime = performance.now();
    let animId = 0;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / DURATION_MS, 1);

      for (const p of particles) {
        p.vy -= 0.0085; // gentle gravity
        p.vx *= 0.992;
        p.mesh.position.x += p.vx;
        p.mesh.position.y += p.vy;
        p.mesh.position.z += p.vz;
        p.mesh.rotation.x += p.rx;
        p.mesh.rotation.y += p.ry;
        p.mesh.rotation.z += p.rz;
      }

      // Smooth fade-out during the final 30%
      const fadeOpacity = progress > 0.7 ? Math.max(0, 1 - (progress - 0.7) / 0.3) : 1;
      for (const m of materials) {
        m.opacity = fadeOpacity;
      }

      renderer.render(scene, camera);

      if (progress < 1) {
        animId = requestAnimationFrame(animate);
      } else {
        setBurstKey(0);
      }
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      ribbonGeo.dispose();
      crayonGeo.dispose();
      starGeo.dispose();
      materials.forEach(m => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [burstKey, intensity]);

  if (!burstKey) return null;

  return createPortal(
    <div
      ref={mountRef}
      aria-hidden="true"
      data-html2canvas-ignore="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 30000
      }}
    />,
    document.body
  );
}
