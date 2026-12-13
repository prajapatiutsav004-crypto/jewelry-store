'use client';

import { useEffect, useRef, useState } from 'react';

export default function Hero3D() {
  const canvasRef = useRef(null);
  const [particles, setParticles] = useState([]);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobileViewport = window.innerWidth < 768;

    if (!prefersReducedMotion) {
      setParticles(
        Array.from({ length: isMobileViewport ? 12 : 24 }, () => ({
          left: `${Math.random() * 100}%`,
          top: `${Math.random() * 100}%`,
          opacity: Math.random() * 0.4 + 0.18,
        }))
      );
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl');
    if (!probeGl) return;
    probeGl.getExtension('WEBGL_lose_context')?.loseContext();

    let cancelled = false;
    let cleanup = () => {};

    import('three').then((THREE) => {
      if (cancelled) return;

      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: !isMobileViewport,
          powerPreference: 'high-performance',
        });
      } catch {
        return;
      }

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 100);

      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileViewport ? 1.5 : 2));

      // Lightweight procedural warm studio environment map (no external JSM imports)
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0xf6ecd1);

      const panelGeo = new THREE.PlaneGeometry(10, 10);
      const keyPanelMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xfff5d6).multiplyScalar(1.8),
        side: THREE.DoubleSide,
      });
      const fillPanelMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xffffff).multiplyScalar(1.4),
        side: THREE.DoubleSide,
      });
      const warmBounceMat = new THREE.MeshBasicMaterial({
        color: 0xe6c36e,
        side: THREE.DoubleSide,
      });
      const emeraldPanelMat = new THREE.MeshBasicMaterial({
        color: 0x059669,
        side: THREE.DoubleSide,
      });

      const topPanel = new THREE.Mesh(panelGeo, keyPanelMat);
      topPanel.position.set(0, 6, 0);
      topPanel.rotation.x = Math.PI / 2;
      envScene.add(topPanel);

      const frontLeftPanel = new THREE.Mesh(panelGeo, fillPanelMat);
      frontLeftPanel.position.set(-6, 2, 5);
      frontLeftPanel.lookAt(0, 0, 0);
      envScene.add(frontLeftPanel);

      const rightPanel = new THREE.Mesh(panelGeo, warmBounceMat);
      rightPanel.position.set(6, 1, 2);
      rightPanel.lookAt(0, 0, 0);
      envScene.add(rightPanel);

      const bottomPanel = new THREE.Mesh(panelGeo, warmBounceMat);
      bottomPanel.position.set(0, -6, 0);
      bottomPanel.rotation.x = -Math.PI / 2;
      envScene.add(bottomPanel);

      const accentPanel = new THREE.Mesh(panelGeo, emeraldPanelMat);
      accentPanel.position.set(-4, -3, -5);
      accentPanel.scale.setScalar(0.5);
      accentPanel.lookAt(0, 0, 0);
      envScene.add(accentPanel);

      const envRT = pmrem.fromScene(envScene, 0.04);
      scene.environment = envRT.texture;
      panelGeo.dispose();
      keyPanelMat.dispose();
      fillPanelMat.dispose();
      warmBounceMat.dispose();
      emeraldPanelMat.dispose();

      // Root sculpture positioned gracefully toward the upper-right on desktop, softer on mobile
      const sculptureGroup = new THREE.Group();
      let baseSculptureY = 0.15;
      const updateSculptureLayout = () => {
        const w = window.innerWidth;
        if (w >= 1024) {
          baseSculptureY = 0.15;
          sculptureGroup.position.set(1.95, baseSculptureY, 0);
          sculptureGroup.scale.setScalar(1.06);
        } else if (w >= 768) {
          baseSculptureY = 0.25;
          sculptureGroup.position.set(1.35, baseSculptureY, 0);
          sculptureGroup.scale.setScalar(0.88);
        } else {
          baseSculptureY = 0.65;
          sculptureGroup.position.set(0.28, baseSculptureY, 0);
          sculptureGroup.scale.setScalar(0.64);
        }
      };
      updateSculptureLayout();
      scene.add(sculptureGroup);

      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xd9a83e,
        metalness: 0.72,
        roughness: 0.24,
        emissive: 0x7c5510,
        emissiveIntensity: 0.28,
      });

      const champagneMat = new THREE.MeshStandardMaterial({
        color: 0xe6c36e,
        metalness: 0.70,
        roughness: 0.28,
        emissive: 0x8a6116,
        emissiveIntensity: 0.22,
      });

      const emeraldMat = new THREE.MeshStandardMaterial({
        color: 0x047857,
        metalness: 0.3,
        roughness: 0.12,
        emissive: 0x022c22,
        emissiveIntensity: 0.3,
      });

      const diamondMat = new THREE.MeshStandardMaterial({
        color: 0xe6d8b8,
        metalness: 0.2,
        roughness: 0.05,
        emissive: 0x825b10,
        emissiveIntensity: 0.14,
        flatShading: true,
      });

      const segs = isMobileViewport ? 28 : 56;
      const tubular = isMobileViewport ? 72 : 120;

      // Outer 22K gold kada torus
      const outerGeo = new THREE.TorusGeometry(1.55, 0.085, segs, tubular);
      const outerRing = new THREE.Mesh(outerGeo, goldMat);
      outerRing.rotation.set(0.45, 0.35, 0.15);
      sculptureGroup.add(outerRing);

      // Interlocking inner champagne kundan ring
      const innerGeo = new THREE.TorusGeometry(1.12, 0.06, segs, tubular);
      const innerRing = new THREE.Mesh(innerGeo, champagneMat);
      innerRing.rotation.set(-0.65, 0.4, 0.8);
      sculptureGroup.add(innerRing);

      // Delicate filigree knot centerpiece
      const knotGeo = new THREE.TorusKnotGeometry(0.48, 0.032, isMobileViewport ? 64 : 110, 14, 2, 3);
      const knotMesh = new THREE.Mesh(knotGeo, goldMat);
      sculptureGroup.add(knotMesh);

      // Orbiting faceted Polki diamonds & emerald gemstones
      const gemGeo = new THREE.OctahedronGeometry(0.095, 0);
      const gems = [];
      const gemCount = 8;
      for (let i = 0; i < gemCount; i += 1) {
        const mesh = new THREE.Mesh(gemGeo, i % 2 === 0 ? emeraldMat : diamondMat);
        const angle = (i / gemCount) * Math.PI * 2;
        const radius = i % 2 === 0 ? 1.55 : 1.12;
        mesh.position.set(
          Math.cos(angle) * radius,
          Math.sin(angle) * radius * 0.48,
          Math.sin(angle) * 0.72
        );
        sculptureGroup.add(mesh);
        gems.push({ mesh, angle, radius, speed: i % 2 === 0 ? 0.35 : -0.48 });
      }

      // 3D floating golden dust particle field across the homepage background
      const dustCount = isMobileViewport ? 65 : 130;
      const dustPositions = new Float32Array(dustCount * 3);
      for (let i = 0; i < dustCount; i += 1) {
        dustPositions[i * 3] = (Math.random() - 0.5) * 11;
        dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 7;
        dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 5;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
      const dustMat = new THREE.PointsMaterial({
        color: 0x825b10,
        size: isMobileViewport ? 0.045 : 0.055,
        transparent: true,
        opacity: 0.65,
      });
      const dustPoints = new THREE.Points(dustGeo, dustMat);
      scene.add(dustPoints);

      // Warm daylight studio lighting for light ivory aesthetic
      const ambientLight = new THREE.AmbientLight(0xfff8eb, 0.75);
      scene.add(ambientLight);

      const keyLight = new THREE.DirectionalLight(0xffe7a8, 2.4);
      keyLight.position.set(4, 5, 6);
      scene.add(keyLight);

      const fillLight = new THREE.PointLight(0xfffaf0, 0.9);
      fillLight.position.set(-5, 2, 4);
      scene.add(fillLight);

      const rimLight = new THREE.PointLight(0x059669, 1.4);
      rimLight.position.set(-3, -3, 3);
      scene.add(rimLight);

      camera.position.z = 5.2;

      let targetMouseX = 0;
      let targetMouseY = 0;
      let currentMouseX = 0;
      let currentMouseY = 0;
      let scrollRatio = Math.min(1, window.scrollY / 1800);

      const handlePointerMove = (e) => {
        targetMouseX = (e.clientX / window.innerWidth - 0.5) * 0.55;
        targetMouseY = (e.clientY / window.innerHeight - 0.5) * 0.4;
      };

      const handleScroll = () => {
        scrollRatio = window.scrollY / 1800;
      };

      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      window.addEventListener('scroll', handleScroll, { passive: true });

      let animationFrameId = null;
      const startTime = performance.now();

      if (prefersReducedMotion) {
        renderer.render(scene, camera);
      } else {
        const animate = (now) => {
          animationFrameId = requestAnimationFrame(animate);
          const t = (now - startTime) * 0.001;

          currentMouseX += (targetMouseX - currentMouseX) * 0.05;
          currentMouseY += (targetMouseY - currentMouseY) * 0.05;

          sculptureGroup.rotation.y = t * 0.16 + currentMouseX + scrollRatio * 1.4;
          sculptureGroup.rotation.x = Math.sin(t * 0.35) * 0.14 + currentMouseY + scrollRatio * 0.35;
          sculptureGroup.position.y =
            baseSculptureY + Math.sin(t * 0.8) * 0.08 - scrollRatio * 0.45;

          outerRing.rotation.z = t * 0.12;
          innerRing.rotation.x = -0.65 + t * 0.18;
          knotMesh.rotation.y = -t * 0.28;
          knotMesh.rotation.z = t * 0.14;

          for (const g of gems) {
            const a = g.angle + t * g.speed;
            g.mesh.position.set(
              Math.cos(a) * g.radius,
              Math.sin(a) * g.radius * 0.48,
              Math.sin(a) * 0.72
            );
            g.mesh.rotation.y = t * 1.1;
            g.mesh.rotation.x = t * 0.7;
          }

          dustPoints.rotation.y = t * 0.03 + currentMouseX * 0.3;
          dustPoints.rotation.x = scrollRatio * 0.25;

          renderer.render(scene, camera);
        };
        animationFrameId = requestAnimationFrame(animate);
      }

      const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.5 : 2));
        updateSculptureLayout();
        if (prefersReducedMotion) renderer.render(scene, camera);
      };

      window.addEventListener('resize', handleResize);

      cleanup = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('scroll', handleScroll);
        window.removeEventListener('resize', handleResize);
        if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
        scene.environment = null;
        envRT.dispose();
        pmrem.dispose();
        outerGeo.dispose();
        innerGeo.dispose();
        knotGeo.dispose();
        gemGeo.dispose();
        dustGeo.dispose();
        goldMat.dispose();
        champagneMat.dispose();
        emeraldMat.dispose();
        diamondMat.dispose();
        dustMat.dispose();
        renderer.dispose();
      };
    });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {/* Warm champagne & ivory radial light washes */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 74% 26%, rgba(212, 175, 55, 0.20), rgba(252, 249, 242, 0) 54%), radial-gradient(circle at 18% 72%, rgba(4, 120, 87, 0.07), rgba(252, 249, 242, 0) 46%)',
        }}
      />

      {/* Instant CSS 3D floating heritage halos behind WebGL sculpture */}
      <div
        className="absolute -right-24 top-16 w-[440px] h-[440px] sm:w-[580px] sm:h-[580px] opacity-65"
        style={{ perspective: '900px' }}
      >
        <div className="w-full h-full rounded-full border border-gold-400/50 animate-orbit-a" />
        <div className="absolute inset-10 rounded-full border border-gold-400/35 animate-orbit-b" />
      </div>

      {/* Interactive Three.js 3D Jewelry Sculpture & Gold Dust */}
      <canvas ref={canvasRef} className="w-full h-full opacity-90" />

      {/* Directional ivory readability veil preserving sculpture luster */}
      <div className="absolute inset-0 bg-gradient-to-r from-luxury-black/82 via-luxury-black/38 to-luxury-black/10 md:from-luxury-black/80 md:via-luxury-black/30 md:to-transparent" />

      {/* Subtle floating gold dust motes */}
      <div className="absolute inset-0">
        {particles.map((style, idx) => (
          <div
            key={idx}
            className="absolute w-1.5 h-1.5 bg-gold-500/50 rounded-full"
            style={style}
          />
        ))}
      </div>
    </div>
  );
}
