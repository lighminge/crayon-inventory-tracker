import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';

export const triggerCrayonCelebration = (intensity: 'normal' | 'big' = 'normal') => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('crayon_celebrate', { detail: { intensity } }));
};

function createWaxGrainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 128;
      const y = Math.random() * 128;
      const shade = 70 + Math.floor(Math.random() * 130);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x, y, 2 + Math.random() * 2, 1 + Math.random() * 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  return tex;
}

function createWritingCrayonMesh(): {
  group: THREE.Group;
  setColor: (hex: string) => void;
} {
  const group = new THREE.Group();
  const waxMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e84a5f'),
    roughness: 0.4,
    metalness: 0.06
  });
  const wrapperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffe0e5'),
    roughness: 0.78,
    metalness: 0.02
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x2c2a29,
    roughness: 0.6
  });

  // Align tip at local origin (0, 0, 0), body extends along +Y
  const tipGeo = new THREE.ConeGeometry(0.24, 0.78, 18);
  tipGeo.rotateX(Math.PI); // point downward to (0, 0, 0)
  const tipMesh = new THREE.Mesh(tipGeo, waxMat);
  tipMesh.position.y = 0.39;
  group.add(tipMesh);

  const bodyGeo = new THREE.CylinderGeometry(0.24, 0.24, 2.3, 18);
  const bodyMesh = new THREE.Mesh(bodyGeo, waxMat);
  bodyMesh.position.y = 1.93;
  group.add(bodyMesh);

  const sleeveGeo = new THREE.CylinderGeometry(0.255, 0.255, 1.55, 18);
  const sleeveMesh = new THREE.Mesh(sleeveGeo, wrapperMat);
  sleeveMesh.position.y = 1.9;
  group.add(sleeveMesh);

  const stripeGeo = new THREE.CylinderGeometry(0.262, 0.262, 0.13, 18);
  const s1 = new THREE.Mesh(stripeGeo, stripeMat);
  s1.position.y = 1.3;
  group.add(s1);
  const s2 = new THREE.Mesh(stripeGeo, stripeMat);
  s2.position.y = 2.5;
  group.add(s2);

  // Tilt like a hand holding a wax crayon writing on paper
  group.rotation.set(0.32, 0.18, -0.46);

  const setColor = (hex: string) => {
    const c = new THREE.Color(hex);
    waxMat.color.copy(c);
    wrapperMat.color.copy(c).lerp(new THREE.Color('#fffdf7'), 0.68);
  };

  return { group, setColor };
}

function createRoundedStickerBackdrop(): THREE.Group {
  const group = new THREE.Group();

  const w = 7.8;
  const h = 5.4;
  const r = 1.35;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h / 2);
  shape.lineTo(w / 2 - r, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

  const stickerGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.1,
    bevelSegments: 3
  });
  stickerGeo.center();

  const stickerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fffdf4'),
    roughness: 0.82,
    metalness: 0.02,
    transparent: true,
    opacity: 0.96
  });
  const stickerMesh = new THREE.Mesh(stickerGeo, stickerMat);
  stickerMesh.position.z = -0.42;
  group.add(stickerMesh);

  // Outer charcoal sketchy rim behind sticker
  const rimGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.18,
    bevelSegments: 2
  });
  rimGeo.center();
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2c2a29'),
    roughness: 0.75,
    transparent: true,
    opacity: 0.92
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.set(0.14, -0.14, -0.58);
  group.add(rimMesh);

  return group;
}

interface StrokeSpec {
  curve: THREE.CatmullRomCurve3;
  color: string;
  radius: number;
  startT: number;
  endT: number;
}

export default function ThreeCelebrationBurst() {
  const [burstKey, setBurstKey] = useState<number>(0);
  const [fallbackMode, setFallbackMode] = useState<boolean>(false);
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleCelebrate = () => {
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      setFallbackMode(Boolean(reducedMotion));
      setBurstKey(Date.now());
    };
    window.addEventListener('crayon_celebrate', handleCelebrate);
    return () => window.removeEventListener('crayon_celebrate', handleCelebrate);
  }, []);

  useEffect(() => {
    if (!burstKey) return;

    if (fallbackMode) {
      const timer = window.setTimeout(() => setBurstKey(0), 1250);
      return () => window.clearTimeout(timer);
    }

    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power'
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 0, 14.5);

    scene.add(new THREE.AmbientLight(0xfffaf0, 1.55));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(-4, 7, 12);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xffe9b5, 0.55);
    fillLight.position.set(6, -5, 8);
    scene.add(fillLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const stickerGroup = createRoundedStickerBackdrop();
    rootGroup.add(stickerGroup);

    const waxBumpTex = createWaxGrainTexture();

    // Hand-drawn chunky wax-crayon "O", "K", and wavy underline curves
    const strokeSpecs: StrokeSpec[] = [
      // "O" — organic hand-drawn oval starting from top-right counterclockwise
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-1.35, 1.48, 0.04),
          new THREE.Vector3(-2.35, 1.25, 0.06),
          new THREE.Vector3(-2.78, 0.25, 0.03),
          new THREE.Vector3(-2.45, -0.82, 0.05),
          new THREE.Vector3(-1.55, -1.18, 0.02),
          new THREE.Vector3(-0.62, -0.78, 0.06),
          new THREE.Vector3(-0.38, 0.28, 0.04),
          new THREE.Vector3(-0.76, 1.28, 0.07),
          new THREE.Vector3(-1.52, 1.52, 0.08)
        ]),
        color: '#e84a5f',
        radius: 0.25,
        startT: 0.05,
        endT: 0.34
      },
      // "K" vertical stem
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.48, 1.56, 0.05),
          new THREE.Vector3(0.42, 0.22, 0.04),
          new THREE.Vector3(0.46, -1.16, 0.06)
        ]),
        color: '#2ecc71',
        radius: 0.25,
        startT: 0.36,
        endT: 0.48
      },
      // "K" upper diagonal arm
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(2.38, 1.44, 0.07),
          new THREE.Vector3(1.42, 0.78, 0.08),
          new THREE.Vector3(0.54, 0.16, 0.06)
        ]),
        color: '#2ecc71',
        radius: 0.24,
        startT: 0.49,
        endT: 0.6
      },
      // "K" lower diagonal leg
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.66, 0.24, 0.09),
          new THREE.Vector3(1.56, -0.45, 0.08),
          new THREE.Vector3(2.48, -1.14, 0.06)
        ]),
        color: '#2ecc71',
        radius: 0.24,
        startT: 0.61,
        endT: 0.72
      },
      // Cheerful wavy crayon underline swoop
      {
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-2.78, -1.78, 0.04),
          new THREE.Vector3(-1.35, -1.58, 0.05),
          new THREE.Vector3(0.25, -1.86, 0.04),
          new THREE.Vector3(1.75, -1.6, 0.06),
          new THREE.Vector3(2.72, -1.72, 0.05)
        ]),
        color: '#f58634',
        radius: 0.16,
        startT: 0.74,
        endT: 0.88
      }
    ];

    interface BuiltStroke {
      spec: StrokeSpec;
      frontGeo: THREE.TubeGeometry;
      shadowGeo: THREE.TubeGeometry;
      frontMat: THREE.MeshStandardMaterial;
      shadowMat: THREE.MeshStandardMaterial;
      totalIndices: number;
    }

    const builtStrokes: BuiltStroke[] = strokeSpecs.map(spec => {
      const tubularSegments = 48;
      const radialSegments = 12;
      const frontGeo = new THREE.TubeGeometry(spec.curve, tubularSegments, spec.radius, radialSegments, false);
      const shadowGeo = new THREE.TubeGeometry(
        spec.curve,
        tubularSegments,
        spec.radius * 1.16,
        radialSegments,
        false
      );

      const totalIndices = frontGeo.index ? frontGeo.index.count : 0;
      frontGeo.setDrawRange(0, 0);
      shadowGeo.setDrawRange(0, 0);

      const frontMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.color),
        roughness: 0.65,
        metalness: 0.04,
        bumpMap: waxBumpTex,
        bumpScale: 0.05,
        transparent: true,
        opacity: 1
      });
      const shadowMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2c2a29'),
        roughness: 0.85,
        transparent: true,
        opacity: 0.88
      });

      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.position.set(0.08, -0.08, -0.14);
      rootGroup.add(shadowMesh);

      const frontMesh = new THREE.Mesh(frontGeo, frontMat);
      rootGroup.add(frontMesh);

      return { spec, frontGeo, shadowGeo, frontMat, shadowMat, totalIndices };
    });

    const writingCrayon = createWritingCrayonMesh();
    rootGroup.add(writingCrayon.group);

    // Small decorative 3D crayon stars around OK once drawn
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.36 : 0.16;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2
    });
    starGeo.center();

    const starConfigs = [
      { pos: new THREE.Vector3(-3.3, 1.75, 0.2), color: '#ffe066' },
      { pos: new THREE.Vector3(3.25, 1.68, 0.22), color: '#2f80ed' },
      { pos: new THREE.Vector3(3.18, -1.65, 0.18), color: '#ff7aa2' }
    ];
    const starMeshes = starConfigs.map(cfg => {
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(cfg.color),
        roughness: 0.38,
        metalness: 0.08,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(starGeo, mat);
      mesh.position.copy(cfg.pos);
      mesh.scale.setScalar(0.001);
      rootGroup.add(mesh);
      return { mesh, mat };
    });

    const DRAW_PHASE_MS = 950;
    const HOLD_PHASE_MS = 650;
    const FADE_PHASE_MS = 350;
    const TOTAL_MS = DRAW_PHASE_MS + HOLD_PHASE_MS + FADE_PHASE_MS;

    const startTime = performance.now();
    let animId = 0;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const drawProgress = Math.min(elapsed / DRAW_PHASE_MS, 1);

      // Sticker spring-in during first 180ms
      const popT = Math.min(elapsed / 220, 1);
      const popScale =
        popT < 1
          ? 0.4 + 0.6 * (1 - Math.pow(1 - popT, 3)) + Math.sin(popT * Math.PI) * 0.12
          : 1;

      let activePenPos: THREE.Vector3 | null = null;
      let activePenColor = '#e84a5f';

      for (const s of builtStrokes) {
        const { startT, endT } = s.spec;
        let localT = 0;
        if (drawProgress >= endT) {
          localT = 1;
        } else if (drawProgress > startT) {
          localT = (drawProgress - startT) / (endT - startT);
          activePenPos = s.spec.curve.getPoint(localT);
          activePenColor = s.spec.color;
        }

        // Round draw count down to multiples of 3 (triangle indices)
        const count = Math.floor((s.totalIndices * localT) / 3) * 3;
        s.frontGeo.setDrawRange(0, count);
        s.shadowGeo.setDrawRange(0, count);
      }

      // Move 3D wax crayon pen tip along the stroke being drawn
      if (activePenPos) {
        writingCrayon.setColor(activePenColor);
        writingCrayon.group.position.set(activePenPos.x, activePenPos.y, activePenPos.z + 0.14);
        writingCrayon.group.rotation.z = -0.46 + Math.sin(elapsed * 0.03) * 0.06;
        writingCrayon.group.scale.setScalar(1);
      } else if (drawProgress < 0.05) {
        const p0 = strokeSpecs[0].curve.getPoint(0);
        writingCrayon.group.position.set(p0.x - 0.6, p0.y + 0.9, 1.2);
        writingCrayon.group.scale.setScalar(popScale);
      } else {
        // Lift crayon away joyfully after writing completes
        const liftT = Math.min(Math.max((elapsed - DRAW_PHASE_MS * 0.88) / 360, 0), 1);
        const lastP = strokeSpecs[strokeSpecs.length - 1].curve.getPoint(1);
        writingCrayon.group.position.set(
          lastP.x + liftT * 2.4,
          lastP.y + liftT * 2.6,
          0.3 + liftT * 2.5
        );
        writingCrayon.group.rotation.z = -0.46 - liftT * 1.4;
        writingCrayon.group.scale.setScalar(Math.max(0.001, 1 - liftT));
      }

      // Pop in stars right after writing completes
      const starT = Math.min(Math.max((elapsed - DRAW_PHASE_MS * 0.78) / 260, 0), 1);
      starMeshes.forEach(({ mesh }, idx) => {
        const sVal = starT > 0 ? starT * (1 + Math.sin(starT * Math.PI) * 0.35) : 0.001;
        mesh.scale.setScalar(sVal);
        mesh.rotation.z = elapsed * 0.003 * (idx % 2 === 0 ? 1 : -1);
        mesh.rotation.y = Math.sin(elapsed * 0.004 + idx) * 0.45;
      });

      // Celebratory gentle 3D bounce & tilt once "OK" is complete
      let bounceScale = popScale;
      if (elapsed > DRAW_PHASE_MS * 0.88 && elapsed < DRAW_PHASE_MS + HOLD_PHASE_MS) {
        const holdElapsed = elapsed - DRAW_PHASE_MS * 0.88;
        bounceScale = 1 + Math.sin(Math.min(holdElapsed / 260, 1) * Math.PI) * 0.1;
      }

      rootGroup.rotation.y = Math.sin(elapsed * 0.0042) * 0.14;
      rootGroup.rotation.x = Math.cos(elapsed * 0.0034) * 0.06;
      rootGroup.rotation.z = Math.sin(elapsed * 0.003) * 0.03;

      // Smooth fade-out during final phase
      let opacity = 1;
      if (elapsed > DRAW_PHASE_MS + HOLD_PHASE_MS) {
        const fadeT = Math.min((elapsed - DRAW_PHASE_MS - HOLD_PHASE_MS) / FADE_PHASE_MS, 1);
        opacity = Math.max(0, 1 - fadeT);
        bounceScale = 1 + fadeT * 0.08;
      }

      rootGroup.scale.setScalar(bounceScale);

      builtStrokes.forEach(s => {
        s.frontMat.opacity = opacity;
        s.shadowMat.opacity = opacity * 0.88;
      });
      starMeshes.forEach(({ mat }) => {
        mat.opacity = opacity;
      });
      stickerGroup.traverse(obj => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
          m.opacity = opacity * 0.94;
        }
      });

      renderer.render(scene, camera);

      if (elapsed < TOTAL_MS) {
        animId = requestAnimationFrame(animate);
      } else {
        setBurstKey(0);
      }
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      waxBumpTex.dispose();
      starGeo.dispose();
      scene.traverse(obj => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach(m => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [burstKey, fallbackMode]);

  if (!burstKey) return null;

  if (fallbackMode) {
    return createPortal(
      <div
        aria-hidden="true"
        data-html2canvas-ignore="true"
        className="crayon-ok-fallback-overlay"
      >
        <div className="crayon-ok-fallback-badge">
          <span className="crayon-ok-letter-o">O</span>
          <span className="crayon-ok-letter-k">K</span>
        </div>
      </div>,
      document.body
    );
  }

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
