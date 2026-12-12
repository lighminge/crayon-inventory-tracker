import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ThreeSketchbookPaperProps {
  enabled: boolean;
  accentColor?: string;
}

function createPaperTextures(): {
  albedoTex: THREE.CanvasTexture;
  bumpTex: THREE.CanvasTexture;
} {
  // 1. Warm cold-press sketchbook paper albedo with subtle dot-grid & ruled fibers
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = 512;
  albedoCanvas.height = 512;
  const ctx = albedoCanvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle organic paper fibers
    for (let i = 0; i < 3800; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const alpha = 0.015 + Math.random() * 0.025;
      ctx.fillStyle = i % 2 === 0 ? `rgba(186, 156, 112, ${alpha})` : `rgba(255, 255, 255, ${alpha * 1.4})`;
      ctx.fillRect(x, y, 1 + Math.random() * 4, 1 + Math.random() * 1.5);
    }

    // Soft hand-drawn sketchbook dot-grid
    ctx.fillStyle = 'rgba(47, 128, 237, 0.09)';
    const step = 32;
    for (let gx = 16; gx < 512; gx += step) {
      for (let gy = 16; gy < 512; gy += step) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const albedoTex = new THREE.CanvasTexture(albedoCanvas);
  albedoTex.wrapS = THREE.RepeatWrapping;
  albedoTex.wrapT = THREE.RepeatWrapping;
  albedoTex.repeat.set(2.4, 2.4);

  // 2. Tactile cold-press cotton paper grain bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d');
  if (bCtx) {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5500; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const v = 96 + Math.floor(Math.random() * 64);
      bCtx.fillStyle = `rgb(${v},${v},${v})`;
      bCtx.fillRect(x, y, 2, 2);
    }
  }
  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(4, 4);

  return { albedoTex, bumpTex };
}

function createCornerStarMesh(colorHex: string): THREE.Mesh {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.55 : 0.25;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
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
    color: new THREE.Color(colorHex),
    roughness: 0.45,
    metalness: 0.08,
    transparent: true,
    opacity: 0.32
  });

  return new THREE.Mesh(geo, mat);
}

export default function ThreeSketchbookPaper({
  enabled,
  accentColor = '#f58634'
}: ThreeSketchbookPaperProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const accentLightRef = useRef<THREE.PointLight | null>(null);
  const starMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  useEffect(() => {
    if (accentLightRef.current) {
      accentLightRef.current.color.set(accentColor);
    }
    if (starMatRef.current) {
      starMatRef.current.color.set(accentColor);
    }
  }, [accentColor]);

  useEffect(() => {
    const host = hostRef.current;
    if (!enabled || !host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power'
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0, 18);

    // Warm overhead desk-lamp lighting to reveal 3D paper fiber grain & page curl
    const ambientLight = new THREE.AmbientLight(0xfffcf5, 1.38);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xfff4df, 0.85);
    sunLight.position.set(-7, 9, 12);
    scene.add(sunLight);

    const pointerLight = new THREE.PointLight(0xfff5d6, 1.15, 22);
    pointerLight.position.set(0, 0, 6);
    scene.add(pointerLight);

    const accentLight = new THREE.PointLight(new THREE.Color(accentColor), 0.72, 20);
    accentLight.position.set(5, -5, 5);
    scene.add(accentLight);
    accentLightRef.current = accentLight;

    const { albedoTex, bumpTex } = createPaperTextures();

    // Main 3D sculpted drawing paper plane (subdivided for organic 3D wave & corner curl)
    const paperGeo = new THREE.PlaneGeometry(1, 1, 32, 32);
    const basePositions = new Float32Array(paperGeo.attributes.position.array);
    const paperMat = new THREE.MeshStandardMaterial({
      map: albedoTex,
      bumpMap: bumpTex,
      bumpScale: 0.14,
      roughness: 0.88,
      metalness: 0.02
    });
    const paperMesh = new THREE.Mesh(paperGeo, paperMat);
    scene.add(paperMesh);

    // Subtle 3D underside shadow backing sheet peeking behind the lifted bottom-right curl
    const backingGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
    const backingMat = new THREE.MeshStandardMaterial({
      color: 0xe6d6bc,
      roughness: 0.95
    });
    const backingMesh = new THREE.Mesh(backingGeo, backingMat);
    backingMesh.position.z = -0.35;
    scene.add(backingMesh);

    // Subtle 3D embossed corner stars in margins (never obtrusive to page content)
    const topRightStar = createCornerStarMesh(accentColor);
    starMatRef.current = topRightStar.material as THREE.MeshStandardMaterial;
    scene.add(topRightStar);

    const bottomLeftStar = createCornerStarMesh('#ffe066');
    scene.add(bottomLeftStar);

    let planeW = 16;
    let planeH = 12;

    const updateSize = () => {
      const w = Math.max(host.clientWidth, 300);
      const h = Math.max(host.clientHeight, 300);
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';

      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      // Match plane dimensions to fill viewport cleanly at z = 0
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      planeH = 2 * Math.tan(vFov / 2) * camera.position.z;
      planeW = planeH * camera.aspect;

      paperMesh.scale.set(planeW * 1.02, planeH * 1.02, 1);
      backingMesh.scale.set(planeW * 1.02, planeH * 1.02, 1);

      const repeatX = Math.max(1.6, w / 340);
      const repeatY = Math.max(1.6, h / 340);
      albedoTex.repeat.set(repeatX, repeatY);
      bumpTex.repeat.set(repeatX * 1.7, repeatY * 1.7);

      topRightStar.position.set(planeW * 0.43, planeH * 0.42, 0.35);
      bottomLeftStar.position.set(-planeW * 0.41, -planeH * 0.42, 0.35);
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(host);

    const mouseTarget = { x: 0, y: 0 };
    const mouseSmooth = { x: 0, y: 0 };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = -((e.clientY - rect.top) / rect.height - 0.5) * 2;
      mouseTarget.x = Math.max(-1.2, Math.min(1.2, nx));
      mouseTarget.y = Math.max(-1.2, Math.min(1.2, ny));
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    let isSkipped = false;
    let animId = 0;
    const startTime = performance.now();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const animate = (now: number) => {
      if (isSkipped) {
        animId = 0;
        return;
      }
      animId = requestAnimationFrame(animate);
      if (document.visibilityState === 'hidden') return;

      const t = (now - startTime) * 0.001;
      mouseSmooth.x += (mouseTarget.x - mouseSmooth.x) * 0.06;
      mouseSmooth.y += (mouseTarget.y - mouseSmooth.y) * 0.06;

      // Move grazing studio light smoothly with cursor over the paper
      pointerLight.position.x = mouseSmooth.x * planeW * 0.38;
      pointerLight.position.y = mouseSmooth.y * planeH * 0.38;

      // Subtle 3D paper wave + realistic bottom-right curled page corner
      const posAttr = paperGeo.attributes.position as THREE.BufferAttribute;
      const curlBreath = prefersReducedMotion ? 0 : Math.sin(t * 1.4) * 0.12;
      const cornerBoost = Math.max(0, mouseSmooth.x * 0.5 - mouseSmooth.y * 0.5) * 0.38;

      for (let i = 0; i < posAttr.count; i++) {
        const bx = basePositions[i * 3]; // -0.5 to 0.5
        const by = basePositions[i * 3 + 1]; // -0.5 to 0.5

        // Soft spiral-binding gutter dip along left edge (bx near -0.5)
        const leftGutter = Math.max(0, (-0.36 - bx) / 0.14);
        const gutterDepth = -leftGutter * leftGutter * 0.45;

        // Gentle organic 3D paper wave across sheet
        const wave = prefersReducedMotion
          ? 0
          : Math.sin(bx * 4.2 + t * 0.7) * Math.cos(by * 3.6 + t * 0.5) * 0.09;

        // Pronounced tactile 3D curled page corner at bottom-right (bx > 0.25, by < -0.25)
        const cx = Math.max(0, (bx - 0.26) / 0.24);
        const cy = Math.max(0, (-0.26 - by) / 0.24);
        const curlFactor = cx * cy;
        const cornerLift = curlFactor * curlFactor * (1.35 + curlBreath + cornerBoost);

        posAttr.setZ(i, gutterDepth + wave + cornerLift);
      }
      posAttr.needsUpdate = true;
      paperGeo.computeVertexNormals();

      // Gentle 3D spin on subtle corner embossed stars
      if (!prefersReducedMotion) {
        topRightStar.rotation.z = t * 0.25;
        topRightStar.rotation.y = Math.sin(t * 0.9) * 0.35 + mouseSmooth.x * 0.2;
        bottomLeftStar.rotation.z = -t * 0.22;
        bottomLeftStar.rotation.x = Math.cos(t * 0.8) * 0.3 + mouseSmooth.y * 0.2;
      }

      // Very gentle camera micro-parallax for true 3D depth perception
      if (!prefersReducedMotion) {
        camera.position.x = mouseSmooth.x * 0.35;
        camera.position.y = mouseSmooth.y * 0.25;
        camera.lookAt(0, 0, 0);
      }

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (isSkipped || animId !== 0) return;
      animId = requestAnimationFrame(animate);
    };

    const stopLoop = () => {
      if (animId !== 0) {
        cancelAnimationFrame(animId);
        animId = 0;
      }
    };

    const handleContentVisibility = (event: Event) => {
      const skipped = Boolean((event as Event & { skipped?: boolean }).skipped);
      isSkipped = skipped;
      if (skipped) stopLoop();
      else startLoop();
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

    startLoop();

    return () => {
      stopLoop();
      accentLightRef.current = null;
      starMatRef.current = null;
      resizeObserver.disconnect();
      window.removeEventListener('mousemove', handleMouseMove);
      if (supportsContentVisibility) {
        host.removeEventListener('contentvisibilityautostatechange', handleContentVisibility);
      }
      observer?.disconnect();

      albedoTex.dispose();
      bumpTex.dispose();
      paperGeo.dispose();
      paperMat.dispose();
      backingGeo.dispose();
      backingMat.dispose();
      topRightStar.geometry.dispose();
      (topRightStar.material as THREE.Material).dispose();
      bottomLeftStar.geometry.dispose();
      (bottomLeftStar.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={hostRef}
      className="three-sketchbook-paper-host"
      aria-hidden="true"
      data-html2canvas-ignore="true"
    />
  );
}
