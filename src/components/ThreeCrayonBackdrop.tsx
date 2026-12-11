import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ThreeCrayonBackdropProps {
  mode: 'login' | 'ambient';
  enabled: boolean;
  accentColor?: string;
}

const CRAYON_PALETTE = [
  '#e84a5f',
  '#f58634',
  '#f0bd24',
  '#67b831',
  '#1ea87a',
  '#199cb0',
  '#2f80ed',
  '#5661d6',
  '#8e54e9',
  '#d946a8',
  '#ff6f61',
  '#9c6644'
];

function createCrayonGroup(hexColor: string, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const waxColor = new THREE.Color(hexColor);
  const wrapperColor = waxColor.clone().lerp(new THREE.Color('#fffdf6'), 0.65);

  const waxMat = new THREE.MeshStandardMaterial({
    color: waxColor,
    roughness: 0.45,
    metalness: 0.05
  });
  const wrapperMat = new THREE.MeshStandardMaterial({
    color: wrapperColor,
    roughness: 0.8,
    metalness: 0.02
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x2c2a29,
    roughness: 0.65
  });

  // Main wax body
  const bodyGeo = new THREE.CylinderGeometry(0.22, 0.22, 2.2, 16);
  const bodyMesh = new THREE.Mesh(bodyGeo, waxMat);
  group.add(bodyMesh);

  // Paper wrapper sleeve
  const wrapperGeo = new THREE.CylinderGeometry(0.232, 0.232, 1.45, 16);
  const wrapperMesh = new THREE.Mesh(wrapperGeo, wrapperMat);
  group.add(wrapperMesh);

  // Top & bottom classic charcoal stripes
  const stripeGeo = new THREE.CylinderGeometry(0.238, 0.238, 0.12, 16);
  const topStripe = new THREE.Mesh(stripeGeo, stripeMat);
  topStripe.position.y = 0.56;
  group.add(topStripe);

  const bottomStripe = new THREE.Mesh(stripeGeo, stripeMat);
  bottomStripe.position.y = -0.56;
  group.add(bottomStripe);

  // Tapered wax tip cone
  const tipGeo = new THREE.ConeGeometry(0.22, 0.72, 16);
  const tipMesh = new THREE.Mesh(tipGeo, waxMat);
  tipMesh.position.y = 1.46;
  group.add(tipMesh);

  group.scale.setScalar(scale);
  return group;
}

function createStarMesh(hexColor: string, scale = 1): THREE.Mesh {
  const shape = new THREE.Shape();
  const spikes = 5;
  const outerR = 0.45;
  const innerR = 0.21;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2
  });
  geo.center();

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexColor),
    roughness: 0.4,
    metalness: 0.08
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(scale);
  return mesh;
}

export default function ThreeCrayonBackdrop({
  mode,
  enabled,
  accentColor = '#2f80ed'
}: ThreeCrayonBackdropProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const accentLightRef = useRef<THREE.PointLight | null>(null);

  useEffect(() => {
    if (accentLightRef.current) {
      accentLightRef.current.color.set(accentColor);
    }
  }, [accentColor]);

  useEffect(() => {
    if (!enabled || !mountRef.current) return;
    const container = mountRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power'
      });
    } catch {
      // Gracefully skip if WebGL is unavailable on the device
      return;
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
    camera.position.set(0, 0, 14);

    // Warm sketchbook studio lighting
    const ambientLight = new THREE.AmbientLight(0xfff9ee, 1.35);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(8, 10, 12);
    scene.add(keyLight);

    const accentLight = new THREE.PointLight(new THREE.Color(accentColor), 1.4, 30);
    accentLight.position.set(-7, -4, 8);
    scene.add(accentLight);
    accentLightRef.current = accentLight;

    interface FloatingItem {
      obj: THREE.Object3D;
      baseX: number;
      baseY: number;
      baseZ: number;
      speedY: number;
      phase: number;
      rotX: number;
      rotY: number;
      rotZ: number;
    }

    const items: FloatingItem[] = [];
    const crayonCount = mode === 'login' ? 10 : 7;
    const starCount = mode === 'login' ? 12 : 8;

    // Distribute floating 3D crayons mainly around the outer framing zones so center stays clean
    for (let i = 0; i < crayonCount; i++) {
      const color = CRAYON_PALETTE[i % CRAYON_PALETTE.length];
      const scale = mode === 'login' ? 0.72 + (i % 3) * 0.14 : 0.58 + (i % 3) * 0.1;
      const crayon = createCrayonGroup(color, scale);

      const side = i % 2 === 0 ? -1 : 1;
      const spreadX = mode === 'login' ? 4.8 + (i % 4) * 1.4 : 6.4 + (i % 3) * 1.5;
      const baseX = side * spreadX + (Math.random() - 0.5) * 1.4;
      const baseY = -4.6 + (i / Math.max(crayonCount - 1, 1)) * 9.2 + (Math.random() - 0.5) * 1.1;
      const baseZ = -2.5 - (i % 4) * 1.4;

      crayon.position.set(baseX, baseY, baseZ);
      crayon.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, (Math.random() - 0.5) * 1.4);
      scene.add(crayon);

      items.push({
        obj: crayon,
        baseX,
        baseY,
        baseZ,
        speedY: 0.45 + (i % 4) * 0.15,
        phase: i * 1.15,
        rotX: (0.002 + (i % 3) * 0.0012) * side,
        rotY: 0.004 + (i % 4) * 0.0015,
        rotZ: (0.0015 + (i % 2) * 0.001) * -side
      });
    }

    for (let i = 0; i < starCount; i++) {
      const color = CRAYON_PALETTE[(i * 2 + 2) % CRAYON_PALETTE.length];
      const scale = mode === 'login' ? 0.55 + (i % 3) * 0.15 : 0.44 + (i % 3) * 0.1;
      const star = createStarMesh(color, scale);

      const side = i % 2 === 0 ? -1 : 1;
      const baseX = side * (3.6 + Math.random() * 6.8);
      const baseY = (Math.random() - 0.5) * 9.8;
      const baseZ = -3.2 - Math.random() * 4.5;

      star.position.set(baseX, baseY, baseZ);
      star.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      scene.add(star);

      items.push({
        obj: star,
        baseX,
        baseY,
        baseZ,
        speedY: 0.55 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
        rotX: 0.004 * side,
        rotY: 0.007,
        rotZ: 0.003 * -side
      });
    }

    const mouseTarget = { x: 0, y: 0 };
    const mouseCurrent = { x: 0, y: 0 };

    const handlePointerMove = (e: MouseEvent) => {
      mouseTarget.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseTarget.y = -(e.clientY / window.innerHeight - 0.5) * 2;
    };

    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('mousemove', handlePointerMove, { passive: true });
    window.addEventListener('resize', handleResize);

    let animId = 0;
    let startTime = performance.now();

    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      if (document.visibilityState === 'hidden') return;

      const t = (now - startTime) * 0.001;
      mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * 0.04;
      mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * 0.04;

      const parallaxStrength = mode === 'login' ? 1.15 : 0.55;
      camera.position.x = mouseCurrent.x * parallaxStrength;
      camera.position.y = mouseCurrent.y * parallaxStrength * 0.7;
      camera.lookAt(0, 0, -2);

      for (const item of items) {
        item.obj.position.y = item.baseY + Math.sin(t * item.speedY + item.phase) * 0.55;
        item.obj.position.x = item.baseX + Math.cos(t * item.speedY * 0.6 + item.phase) * 0.25;
        item.obj.rotation.x += item.rotX;
        item.obj.rotation.y += item.rotY;
        item.obj.rotation.z += item.rotZ;
      }

      renderer.render(scene, camera);
    };

    startTime = performance.now();
    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      accentLightRef.current = null;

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
  }, [mode, enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      data-html2canvas-ignore="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 0,
        opacity: mode === 'login' ? 0.82 : 0.42,
        transition: 'opacity 0.4s ease'
      }}
    />
  );
}
