import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export interface SidebarCrayonDef {
  to: string;
  bodyColor: string;
  wrapperColor: string;
  tipShade: string;
}

interface ThreeCrayonSidebarProps {
  items: SidebarCrayonDef[];
  activeIndex: number;
  hoveredIndex: number | null;
  enabled: boolean;
  trayRef: React.RefObject<HTMLElement | null>;
  itemRefs: React.MutableRefObject<Array<HTMLAnchorElement | null>>;
  onReadyChange?: (ready: boolean) => void;
}

interface SlotMetrics {
  left: number;
  width: number;
  centerY: number;
  height: number;
}

interface CrayonRig {
  group: THREE.Group;
  bodySpinGroup: THREE.Group;
  wrapperMat: THREE.MeshStandardMaterial;
  baseWrapperColor: THREE.Color;
  activeWrapperColor: THREE.Color;
  bodyColor: THREE.Color;
  baseCenterX: number;
  baseCenterY: number;
  length: number;
  x: number;
  vx: number;
  z: number;
  vz: number;
  roll: number;
  vRoll: number;
  targetRoll: number;
  tiltZ: number;
  scale: number;
}

interface SparkleParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
}

function buildHorizontalCrayonRig(
  def: SidebarCrayonDef,
  length: number,
  height: number
): {
  group: THREE.Group;
  bodySpinGroup: THREE.Group;
  wrapperMat: THREE.MeshStandardMaterial;
  baseWrapperColor: THREE.Color;
  activeWrapperColor: THREE.Color;
  bodyColor: THREE.Color;
} {
  const group = new THREE.Group();
  const bodySpinGroup = new THREE.Group();
  group.add(bodySpinGroup);

  const radius = Math.max(12, height * 0.43);
  const tipLen = 34;
  const tailLen = 16;
  const neckLen = 8;
  const sleeveLen = Math.max(40, length - tipLen - tailLen - neckLen);

  const bodyColor = new THREE.Color(def.bodyColor);
  const baseWrapperColor = new THREE.Color(def.wrapperColor);
  const activeWrapperColor = baseWrapperColor.clone().lerp(new THREE.Color('#ffffff'), 0.62);

  const waxMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.36,
    metalness: 0.06
  });

  const wrapperMat = new THREE.MeshStandardMaterial({
    color: baseWrapperColor,
    roughness: 0.72,
    metalness: 0.02
  });

  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x2c2a29,
    roughness: 0.58,
    metalness: 0.05
  });

  const leftEdge = -length / 2;

  // 1. Left wax tail cap + rounded end
  const tailGeo = new THREE.CylinderGeometry(radius, radius, tailLen, 22);
  tailGeo.rotateZ(-Math.PI / 2);
  const tailMesh = new THREE.Mesh(tailGeo, waxMat);
  tailMesh.position.x = leftEdge + tailLen / 2;
  bodySpinGroup.add(tailMesh);

  const tailEndGeo = new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  tailEndGeo.rotateZ(Math.PI / 2);
  const tailEndMesh = new THREE.Mesh(tailEndGeo, waxMat);
  tailEndMesh.scale.set(0.32, 1, 1);
  tailEndMesh.position.x = leftEdge;
  bodySpinGroup.add(tailEndMesh);

  // 2. Central paper wrapper sleeve
  const sleeveStart = leftEdge + tailLen;
  const sleeveCenter = sleeveStart + sleeveLen / 2;
  const sleeveGeo = new THREE.CylinderGeometry(radius * 1.04, radius * 1.04, sleeveLen, 24);
  sleeveGeo.rotateZ(-Math.PI / 2);
  const sleeveMesh = new THREE.Mesh(sleeveGeo, wrapperMat);
  sleeveMesh.position.x = sleeveCenter;
  bodySpinGroup.add(sleeveMesh);

  // 3. Classic Crayola-style dual charcoal + pigment bands on both ends of sleeve
  const bandGeo = new THREE.CylinderGeometry(radius * 1.06, radius * 1.06, 3.6, 24);
  bandGeo.rotateZ(-Math.PI / 2);
  const innerAccentGeo = new THREE.CylinderGeometry(radius * 1.055, radius * 1.055, 3.0, 24);
  innerAccentGeo.rotateZ(-Math.PI / 2);

  const leftBandX = sleeveStart + 7;
  const rightBandX = sleeveStart + sleeveLen - 7;

  const leftOuter = new THREE.Mesh(bandGeo, stripeMat);
  leftOuter.position.x = leftBandX - 3.4;
  bodySpinGroup.add(leftOuter);

  const leftMid = new THREE.Mesh(innerAccentGeo, waxMat);
  leftMid.position.x = leftBandX;
  bodySpinGroup.add(leftMid);

  const leftInner = new THREE.Mesh(bandGeo, stripeMat);
  leftInner.position.x = leftBandX + 3.4;
  bodySpinGroup.add(leftInner);

  const rightOuter = new THREE.Mesh(bandGeo, stripeMat);
  rightOuter.position.x = rightBandX + 3.4;
  bodySpinGroup.add(rightOuter);

  const rightMid = new THREE.Mesh(innerAccentGeo, waxMat);
  rightMid.position.x = rightBandX;
  bodySpinGroup.add(rightMid);

  const rightInner = new THREE.Mesh(bandGeo, stripeMat);
  rightInner.position.x = rightBandX - 3.4;
  bodySpinGroup.add(rightInner);

  // 4. Right wax neck
  const neckStart = sleeveStart + sleeveLen;
  const neckGeo = new THREE.CylinderGeometry(radius, radius, neckLen, 22);
  neckGeo.rotateZ(-Math.PI / 2);
  const neckMesh = new THREE.Mesh(neckGeo, waxMat);
  neckMesh.position.x = neckStart + neckLen / 2;
  bodySpinGroup.add(neckMesh);

  // 5. Tapered 3D conical wax tip + soft rounded wax nib
  const tipStart = neckStart + neckLen;
  const tipGeo = new THREE.ConeGeometry(radius, tipLen, 24);
  tipGeo.rotateZ(-Math.PI / 2);
  const tipMesh = new THREE.Mesh(tipGeo, waxMat);
  tipMesh.position.x = tipStart + tipLen / 2;
  bodySpinGroup.add(tipMesh);

  const nibGeo = new THREE.SphereGeometry(radius * 0.16, 12, 10);
  const nibMesh = new THREE.Mesh(nibGeo, waxMat);
  nibMesh.position.x = tipStart + tipLen - 1.5;
  bodySpinGroup.add(nibMesh);

  return {
    group,
    bodySpinGroup,
    wrapperMat,
    baseWrapperColor,
    activeWrapperColor,
    bodyColor
  };
}

export default function ThreeCrayonSidebar({
  items,
  activeIndex,
  hoveredIndex,
  enabled,
  trayRef,
  itemRefs,
  onReadyChange
}: ThreeCrayonSidebarProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > 960 : true
  );
  const activeIndexRef = useRef(activeIndex);
  const hoveredIndexRef = useRef(hoveredIndex);
  const prevActiveIndexRef = useRef(activeIndex);
  const spawnBurstRef = useRef<((idx: number) => void) | null>(null);
  const triggerSpinRef = useRef<((idx: number, deltaRad: number) => void) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 961px)');
    const handleChange = () => setIsDesktop(mq.matches);
    handleChange();
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const prev = prevActiveIndexRef.current;
    activeIndexRef.current = activeIndex;
    if (prev !== activeIndex && activeIndex >= 0) {
      prevActiveIndexRef.current = activeIndex;
      triggerSpinRef.current?.(activeIndex, Math.PI * 2);
      spawnBurstRef.current?.(activeIndex);
    }
  }, [activeIndex]);

  useEffect(() => {
    const prevHover = hoveredIndexRef.current;
    hoveredIndexRef.current = hoveredIndex;
    if (hoveredIndex !== null && hoveredIndex !== prevHover && hoveredIndex !== activeIndexRef.current) {
      triggerSpinRef.current?.(hoveredIndex, 0.45);
    }
  }, [hoveredIndex]);

  const itemsSignature = items.map(i => `${i.to}:${i.bodyColor}`).join('|');

  useEffect(() => {
    const host = hostRef.current;
    const tray = trayRef.current;
    if (!enabled || !isDesktop || !host || !tray || items.length === 0) {
      onReadyChange?.(false);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power'
      });
    } catch {
      onReadyChange?.(false);
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const fov = 24;
    const fovRad = THREE.MathUtils.degToRad(fov);
    const camera = new THREE.PerspectiveCamera(fov, 1, 10, 6000);

    // Warm tactile crayon box studio lights
    const ambientLight = new THREE.AmbientLight(0xfffaf0, 1.45);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(-120, 260, 420);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffe8b5, 0.62);
    rimLight.position.set(220, -180, 160);
    scene.add(rimLight);

    const pointerLight = new THREE.PointLight(0xffffff, 0.85, 420);
    pointerLight.position.set(40, 0, 140);
    scene.add(pointerLight);

    let hostWidth = Math.max(host.clientWidth, 320);
    let hostHeight = Math.max(host.clientHeight, 360);

    const updateCameraProjection = () => {
      hostWidth = Math.max(host.clientWidth, 320);
      hostHeight = Math.max(host.clientHeight, 360);
      renderer.setSize(hostWidth, hostHeight, false);
      renderer.domElement.style.width = `${hostWidth}px`;
      renderer.domElement.style.height = `${hostHeight}px`;

      camera.aspect = hostWidth / hostHeight;
      const camZ = hostHeight / 2 / Math.tan(fovRad / 2);
      camera.position.set(0, 0, camZ);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    };

    const measureSlots = (): SlotMetrics[] => {
      const hostLeft = host.offsetLeft;
      const hostTop = host.offsetTop;
      return items.map((_, idx) => {
        const el = itemRefs.current[idx];
        if (el) {
          return {
            left: el.offsetLeft - hostLeft,
            width: Math.max(el.offsetWidth, 180),
            centerY: el.offsetTop - hostTop + el.offsetHeight / 2,
            height: Math.max(el.offsetHeight, 40)
          };
        }
        return {
          left: 22,
          width: 252,
          centerY: 42 + idx * 55,
          height: 46
        };
      });
    };

    updateCameraProjection();
    const initialSlots = measureSlots();

    const rigs: CrayonRig[] = items.map((def, idx) => {
      const slot = initialSlots[idx];
      const built = buildHorizontalCrayonRig(def, slot.width, slot.height);
      const baseCenterX = slot.left + slot.width / 2 - hostWidth / 2;
      const baseCenterY = hostHeight / 2 - slot.centerY;

      const isActive = idx === activeIndexRef.current;
      const initX = isActive ? 34 : 0;
      const initZ = isActive ? 26 : 0;

      built.group.position.set(baseCenterX + initX, baseCenterY, initZ);
      if (isActive) {
        built.wrapperMat.color.copy(built.activeWrapperColor);
      }
      scene.add(built.group);

      return {
        ...built,
        baseCenterX,
        baseCenterY,
        length: slot.width,
        x: initX,
        vx: 0,
        z: initZ,
        vz: 0,
        roll: 0,
        vRoll: 0,
        targetRoll: 0,
        tiltZ: isActive ? -0.018 : 0,
        scale: isActive ? 1.03 : 1
      };
    });

    // Sparkle particles emitted from crayon tip when drawn out
    const sparkles: SparkleParticle[] = [];
    const sparkleGeo = new THREE.OctahedronGeometry(4.2, 0);

    const spawnBurst = (idx: number) => {
      const rig = rigs[idx];
      if (!rig) return;
      const tipWorldX = rig.baseCenterX + rig.x + rig.length / 2 - 4;
      const tipWorldY = rig.baseCenterY;
      const tipWorldZ = rig.z + 18;

      for (let i = 0; i < 14; i++) {
        const useGold = i % 3 === 0;
        const mat = new THREE.MeshStandardMaterial({
          color: useGold ? 0xffe066 : rig.bodyColor.getHex(),
          roughness: 0.3,
          metalness: 0.15,
          transparent: true,
          opacity: 1
        });
        const mesh = new THREE.Mesh(sparkleGeo, mat);
        mesh.position.set(
          tipWorldX + (Math.random() - 0.5) * 10,
          tipWorldY + (Math.random() - 0.5) * 16,
          tipWorldZ + (Math.random() - 0.5) * 10
        );
        mesh.scale.setScalar(0.65 + Math.random() * 0.75);
        scene.add(mesh);

        const angle = (Math.random() - 0.5) * Math.PI * 0.9;
        const speed = 1.4 + Math.random() * 2.8;
        sparkles.push({
          mesh,
          vx: Math.cos(angle) * speed + 1.2,
          vy: Math.sin(angle) * speed + 0.6,
          vz: (Math.random() - 0.2) * 2.2,
          rotSpeed: (Math.random() - 0.5) * 0.28,
          life: 0,
          maxLife: 0.6 + Math.random() * 0.35
        });
      }
    };

    const triggerSpin = (idx: number, deltaRad: number) => {
      const rig = rigs[idx];
      if (!rig) return;
      rig.targetRoll += deltaRad;
    };

    spawnBurstRef.current = spawnBurst;
    triggerSpinRef.current = triggerSpin;

    const syncLayoutPositions = () => {
      updateCameraProjection();
      const slots = measureSlots();
      rigs.forEach((rig, idx) => {
        const slot = slots[idx];
        if (!slot) return;
        rig.baseCenterX = slot.left + slot.width / 2 - hostWidth / 2;
        rig.baseCenterY = hostHeight / 2 - slot.centerY;
      });
    };

    const resizeObserver = new ResizeObserver(() => {
      syncLayoutPositions();
    });
    resizeObserver.observe(tray);
    window.addEventListener('resize', syncLayoutPositions);

    // Track pointer smoothly across tray to move specular highlight
    const handlePointerMove = (e: MouseEvent) => {
      const rect = host.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      pointerLight.position.x = px - hostWidth / 2;
      pointerLight.position.y = hostHeight / 2 - py;
    };
    tray.addEventListener('mousemove', handlePointerMove, { passive: true });

    // Efficient background processing: pause WebGL loop when skipped/off-screen
    let isSkipped = false;
    let animId = 0;
    let lastTime = performance.now();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderFrame = (now: number) => {
      if (isSkipped) {
        animId = 0;
        return;
      }
      animId = requestAnimationFrame(renderFrame);
      if (document.visibilityState === 'hidden') return;

      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      const t = now * 0.001;

      const currActive = activeIndexRef.current;
      const currHover = hoveredIndexRef.current;

      // Damped spring constants for juicy tactile crayon pull-out
      const stiffness = prefersReducedMotion ? 260 : 195;
      const damping = prefersReducedMotion ? 32 : 16.5;

      for (let i = 0; i < rigs.length; i++) {
        const rig = rigs[i];
        const isActive = i === currActive;
        const isHovered = i === currHover;

        const targetX = isActive ? 34 : isHovered ? 16 : 0;
        const targetZ = isActive ? 28 : isHovered ? 14 : 0;
        const targetScale = isActive ? 1.035 : isHovered ? 1.015 : 1.0;
        const targetTiltZ = isActive ? -0.018 : isHovered ? -0.008 : 0;

        // Horizontal pull-out spring
        const forceX = (targetX - rig.x) * stiffness;
        rig.vx = (rig.vx + forceX * dt) * Math.exp(-damping * dt);
        rig.x += rig.vx * dt;

        // 3D depth lift spring
        const forceZ = (targetZ - rig.z) * stiffness;
        rig.vz = (rig.vz + forceZ * dt) * Math.exp(-damping * dt);
        rig.z += rig.vz * dt;

        // 3D barrel-roll rotation spring around cylinder axis
        const rollStiffness = 120;
        const rollDamping = 11.5;
        const forceRoll = (rig.targetRoll - rig.roll) * rollStiffness;
        rig.vRoll = (rig.vRoll + forceRoll * dt) * Math.exp(-rollDamping * dt);
        rig.roll += rig.vRoll * dt;

        rig.scale += (targetScale - rig.scale) * Math.min(1, dt * 14);
        rig.tiltZ += (targetTiltZ - rig.tiltZ) * Math.min(1, dt * 12);

        const floatY =
          !prefersReducedMotion && isActive ? Math.sin(t * 2.6) * 1.4 : 0;
        const idleBreathRoll =
          !prefersReducedMotion && isActive ? Math.sin(t * 1.8) * 0.08 : 0;

        rig.group.position.set(
          rig.baseCenterX + rig.x,
          rig.baseCenterY + floatY,
          rig.z
        );
        rig.group.scale.setScalar(rig.scale);
        rig.group.rotation.z = rig.tiltZ;
        rig.group.rotation.y = isActive ? -0.055 : isHovered ? -0.025 : 0;
        rig.bodySpinGroup.rotation.x = rig.roll + idleBreathRoll;

        // Smoothly brighten paper sleeve when pulled out
        const targetColor = isActive ? rig.activeWrapperColor : rig.baseWrapperColor;
        rig.wrapperMat.color.lerp(targetColor, Math.min(1, dt * 10));
      }

      // Update tip wax sparkles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          scene.remove(sp.mesh);
          (sp.mesh.material as THREE.Material).dispose();
          sparkles.splice(i, 1);
          continue;
        }
        sp.vy -= 4.2 * dt;
        sp.mesh.position.x += sp.vx;
        sp.mesh.position.y += sp.vy;
        sp.mesh.position.z += sp.vz;
        sp.mesh.rotation.x += sp.rotSpeed;
        sp.mesh.rotation.y += sp.rotSpeed * 1.3;
        const progress = sp.life / sp.maxLife;
        (sp.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - progress);
        sp.mesh.scale.setScalar(Math.max(0.01, (1 - progress * 0.65)));
      }

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (isSkipped || animId !== 0) return;
      lastTime = performance.now();
      animId = requestAnimationFrame(renderFrame);
    };

    const stopLoop = () => {
      if (animId !== 0) {
        cancelAnimationFrame(animId);
        animId = 0;
      }
    };

    // Use contentvisibilityautostatechange directly on the content-visibility: auto host
    const handleContentVisibility = (event: Event) => {
      const skipped = Boolean((event as Event & { skipped?: boolean }).skipped);
      isSkipped = skipped;
      if (skipped) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const supportsContentVisibility = 'contentVisibility' in document.documentElement.style;
    let observer: IntersectionObserver | null = null;

    if (supportsContentVisibility) {
      host.addEventListener('contentvisibilityautostatechange', handleContentVisibility);
    } else if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        entries => {
          const visible = entries.some(entry => entry.isIntersecting);
          isSkipped = !visible;
          if (visible) startLoop();
          else stopLoop();
        },
        { rootMargin: '160px' }
      );
      observer.observe(host);
    }

    onReadyChange?.(true);
    startLoop();

    return () => {
      stopLoop();
      spawnBurstRef.current = null;
      triggerSpinRef.current = null;
      resizeObserver.disconnect();
      window.removeEventListener('resize', syncLayoutPositions);
      tray.removeEventListener('mousemove', handlePointerMove);
      if (supportsContentVisibility) {
        host.removeEventListener('contentvisibilityautostatechange', handleContentVisibility);
      }
      observer?.disconnect();

      sparkles.forEach(sp => {
        scene.remove(sp.mesh);
        (sp.mesh.material as THREE.Material).dispose();
      });
      sparkleGeo.dispose();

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
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      onReadyChange?.(false);
    };
  }, [enabled, isDesktop, itemsSignature, trayRef, itemRefs, onReadyChange]);

  if (!enabled || !isDesktop) return null;

  return (
    <div
      ref={hostRef}
      className="three-crayon-sidebar-host"
      aria-hidden="true"
      data-html2canvas-ignore="true"
    />
  );
}
