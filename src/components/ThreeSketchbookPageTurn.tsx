import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface ThreeSketchbookPageTurnProps {
  routeKey: string;
  enabled: boolean;
  accentColor?: string;
}

function createSketchbookSheetTexture(accentColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm cold-press sketchbook paper base
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle paper grain fibers
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const alpha = 0.02 + Math.random() * 0.025;
      ctx.fillStyle = i % 2 === 0 ? `rgba(176, 146, 102, ${alpha})` : `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(x, y, 2 + Math.random() * 3, 1.5);
    }

    // Subtle sketchbook dot-grid
    ctx.fillStyle = 'rgba(47, 128, 237, 0.11)';
    for (let x = 36; x < 496; x += 28) {
      for (let y = 36; y < 496; y += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Left red margin rule
    ctx.fillStyle = 'rgba(232, 74, 95, 0.22)';
    ctx.fillRect(28, 0, 2.5, 512);

    // Hand-drawn crayon header stroke across top of turning sheet
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(46, 34);
    ctx.bezierCurveTo(150, 22, 260, 44, 370, 28);
    ctx.quadraticCurveTo(430, 22, 476, 34);
    ctx.stroke();

    // Subtle faint sketch placeholder lines on the turning sheet
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#595552';
    for (let row = 0; row < 8; row++) {
      const ry = 76 + row * 50;
      ctx.fillRect(52, ry, 280 + ((row * 53) % 140), 7);
      ctx.fillRect(52, ry + 16, 190 + ((row * 37) % 180), 5);
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export default function ThreeSketchbookPageTurn({
  routeKey,
  enabled,
  accentColor = '#f58634'
}: ThreeSketchbookPageTurnProps) {
  const [flipSession, setFlipSession] = useState<{ id: number; color: string } | null>(null);
  const prevRouteRef = useRef<string>(routeKey);
  const prevColorRef = useRef<string>(accentColor);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prevRouteRef.current !== routeKey) {
      const outgoingColor = prevColorRef.current;
      prevRouteRef.current = routeKey;
      prevColorRef.current = accentColor;

      if (!enabled) return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

      setFlipSession({ id: Date.now(), color: outgoingColor });
    } else {
      prevColorRef.current = accentColor;
    }
  }, [routeKey, enabled, accentColor]);

  useEffect(() => {
    if (!flipSession || !hostRef.current) return;
    const host = hostRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power'
      });
    } catch {
      setFlipSession(null);
      return;
    }

    const w = Math.max(host.clientWidth, 320);
    const h = Math.max(host.clientHeight, 360);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const fov = 36;
    const camera = new THREE.PerspectiveCamera(fov, w / h, 0.1, 120);
    camera.position.set(0, 0, 18);

    // Warm studio light so the curling page catches authentic paper highlights and fold shadows
    scene.add(new THREE.AmbientLight(0xfffaf0, 1.25));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(6, 9, 14);
    scene.add(keyLight);
    const backLight = new THREE.DirectionalLight(0xffe6b8, 0.72);
    backLight.position.set(-8, -4, 10);
    scene.add(backLight);

    const vFov = THREE.MathUtils.degToRad(fov);
    const planeH = 2 * Math.tan(vFov / 2) * camera.position.z;
    const planeW = planeH * camera.aspect;

    // Sweeping cast shadow beneath the turning page
    const shadowGeo = new THREE.PlaneGeometry(planeW * 0.45, planeH * 1.04);
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 16;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createLinearGradient(0, 0, 128, 0);
      grad.addColorStop(0, 'rgba(44, 42, 41, 0)');
      grad.addColorStop(0.55, 'rgba(44, 42, 41, 0.24)');
      grad.addColorStop(1, 'rgba(44, 42, 41, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 16);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.set(planeW * 0.4, 0, -0.08);
    scene.add(shadowMesh);

    // Subdivided sketchbook page hinged at its left spiral edge (u = 0 -> x = -planeW/2)
    const segX = 34;
    const segY = 14;
    const pageGeo = new THREE.PlaneGeometry(planeW, planeH, segX, segY);
    const basePos = new Float32Array(pageGeo.attributes.position.array);
    const sheetTex = createSketchbookSheetTexture(flipSession.color);
    const pageMat = new THREE.MeshStandardMaterial({
      map: sheetTex,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.98
    });
    const pageMesh = new THREE.Mesh(pageGeo, pageMat);
    scene.add(pageMesh);

    const DURATION_MS = 620;
    const startTime = performance.now();
    let animId = 0;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(elapsed / DURATION_MS, 1);
      // Smooth ease-in-out cubic for natural paper flip momentum
      const t = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      const posAttr = pageGeo.attributes.position as THREE.BufferAttribute;
      const spineX = -planeW / 2;

      // Page turns from right (0 rad) over left spiral spine (up to ~0.92 * PI)
      const baseAngle = t * Math.PI * 0.94;
      // Organic paper flex/lag: outer edge (u = 1) bends softly behind the hinge while lifting
      const curlLag = Math.sin(t * Math.PI) * 0.58;
      // Subtle diagonal corner-lead (bottom-right lifts slightly ahead of top-right)
      const cornerLead = Math.sin(t * Math.PI) * 0.16;

      for (let i = 0; i < posAttr.count; i++) {
        const bx = basePos[i * 3]; // -planeW/2 .. +planeW/2
        const by = basePos[i * 3 + 1]; // -planeH/2 .. +planeH/2

        const u = (bx - spineX) / planeW; // 0 at left spiral spine, 1 at right page edge
        const v = (by + planeH / 2) / planeH; // 0 at bottom, 1 at top

        const distFromSpine = u * planeW;
        // Progressive bend along the sheet width so it curls like flexible thick drawing paper
        const localAngle = Math.max(
          0,
          Math.min(Math.PI * 0.98, baseAngle - curlLag * u * u + cornerLead * (1 - v) * u)
        );

        const newX = spineX + Math.cos(localAngle) * distFromSpine;
        // Gentle upward arch + real 3D Z projection toward viewer as page flips
        const archZ = Math.sin(localAngle) * distFromSpine * 0.72;
        // Tiny subtle paper ripple near outer margin
        const edgeFlutter = Math.sin(u * Math.PI) * Math.sin(t * Math.PI) * 0.22;

        posAttr.setXYZ(i, newX, by, archZ + edgeFlutter);
      }
      posAttr.needsUpdate = true;
      pageGeo.computeVertexNormals();

      // Sweep cast shadow from right to left beneath the turning sheet
      shadowMesh.position.x = spineX + Math.cos(baseAngle * 0.85) * (planeW * 0.52);
      shadowMat.opacity = Math.sin(rawT * Math.PI) * 0.85;

      // Soft fade-out in the final 24% so completion is seamless
      if (rawT > 0.76) {
        pageMat.opacity = Math.max(0, (1 - (rawT - 0.76) / 0.24) * 0.98);
      } else {
        pageMat.opacity = 0.98;
      }

      renderer.render(scene, camera);

      if (rawT < 1) {
        animId = requestAnimationFrame(animate);
      } else {
        setFlipSession(null);
      }
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      pageGeo.dispose();
      pageMat.dispose();
      sheetTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [flipSession]);

  if (!flipSession) return null;

  return (
    <div
      ref={hostRef}
      className="three-page-turn-overlay"
      aria-hidden="true"
      data-html2canvas-ignore="true"
    />
  );
}
