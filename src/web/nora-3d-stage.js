/* Nora 5.0 Smooth Rounded 3D Spatial Engine — Multi-Angle Three.js Core */
import * as THREE from '/vendor/three/three.module.js';

function addStudioLights(scene, palette) {
  scene.add(new THREE.AmbientLight(0xdbeafe, 0.95));
  scene.add(new THREE.HemisphereLight(palette.key, palette.rim, 0.85));

  const keyLight = new THREE.DirectionalLight(palette.key, 2.5);
  keyLight.position.set(5.5, 7.5, 6.5);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(palette.rim, 4.8, 30);
  rimLight.position.set(-5.5, -2.5, -4.5);
  scene.add(rimLight);

  const warmAccent = new THREE.PointLight(palette.accent, 3.8, 26);
  warmAccent.position.set(4.5, -4.0, 5.0);
  scene.add(warmAccent);
}

function makeRoundedShieldGeo(radius = 1.25, depth = 0.28) {
  const s = new THREE.Shape();
  const r = radius;
  const k = r * 0.62;
  s.moveTo(0, r * 1.15);
  s.bezierCurveTo(k, r * 1.15, r * 1.05, k, r * 1.02, 0.05);
  s.bezierCurveTo(r * 0.98, -r * 0.72, r * 0.42, -r * 1.05, 0, -r * 1.22);
  s.bezierCurveTo(-r * 0.42, -r * 1.05, -r * 0.98, -r * 0.72, -r * 1.02, 0.05);
  s.bezierCurveTo(-r * 1.05, k, -k, r * 1.15, 0, r * 1.15);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.14,
    bevelSegments: 8,
    curveSegments: 28
  });
  geo.center();
  return geo;
}

function makeSplineRibbon(radius, waves, amplitude, tilt) {
  const pts = [];
  const count = 48;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    const y = Math.sin(a * waves) * amplitude;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 128, 0.048, 16, true),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.42,
      roughness: 0.15,
      metalness: 0.82,
      clearcoat: 1.0
    })
  );
  mesh.rotation.x = tilt;
  return mesh;
}

export function mountNora3DStage(canvas, options = {}) {
  if (!canvas || canvas.dataset.nora3dMounted === '1') return null;
  canvas.dataset.nora3dMounted = '1';

  const mode = options.mode || canvas.getAttribute('data-nora-3d') || 'home-core';
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const palettes = {
    'home-core': { key: 0x2dd4bf, rim: 0xa78bfa, accent: 0xfb923c, bg: 0x090d16 },
    'voice-ai': { key: 0x38bdf8, rim: 0xf472b6, accent: 0xfacc15, bg: 0x0a0d17 },
    'privacy-vault': { key: 0x34d399, rim: 0x6366f1, accent: 0x38bdf8, bg: 0x080c14 }
  };
  const pal = palettes[mode] || palettes['home-core'];

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (_) {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 1.35, 6.4);

  addStudioLights(scene, pal);

  // Soft cosmic particle mist
  const pCount = 160;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const r = 3.2 + Math.random() * 5.2;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    pPos[i * 3 + 2] = r * Math.cos(ph);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.06, transparent: true, opacity: 0.72 })
  );
  scene.add(stars);

  const root = new THREE.Group();
  scene.add(root);

  const ribbons = [];
  const capsules = [];
  let coreMesh = null;

  if (mode === 'voice-ai') {
    coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 48, 36),
      new THREE.MeshPhysicalMaterial({
        color: pal.key,
        emissive: pal.rim,
        emissiveIntensity: 0.45,
        roughness: 0.14,
        metalness: 0.65,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12
      })
    );
    const knot = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.48, 0.055, 160, 24, 2, 3),
      new THREE.MeshPhysicalMaterial({
        color: pal.accent,
        emissive: pal.key,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.85,
        clearcoat: 1.0
      })
    );
    root.add(coreMesh, knot);
    ribbons.push(knot);

    // 24 smooth rounded CapsuleGeometry radial voice nodes (ZERO boxy bars)
    const count = 24;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const col = i % 3 === 0 ? pal.key : (i % 3 === 1 ? pal.rim : pal.accent);
      const cap = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.085, 0.55, 12, 20),
        new THREE.MeshPhysicalMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.42,
          roughness: 0.18,
          metalness: 0.72,
          clearcoat: 1.0
        })
      );
      cap.position.set(Math.cos(angle) * 2.25, 0, Math.sin(angle) * 2.25);
      root.add(cap);
      capsules.push(cap);
    }
  } else if (mode === 'privacy-vault') {
    coreMesh = new THREE.Mesh(
      makeRoundedShieldGeo(1.05, 0.24),
      new THREE.MeshPhysicalMaterial({
        color: pal.key,
        emissive: pal.rim,
        emissiveIntensity: 0.38,
        roughness: 0.16,
        metalness: 0.78,
        clearcoat: 1.0
      })
    );
    root.add(coreMesh);
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(1.75 + i * 0.34, 0.045, 24, 96),
        new THREE.MeshPhysicalMaterial({
          color: i === 0 ? pal.key : (i === 1 ? pal.rim : pal.accent),
          emissive: i === 0 ? pal.key : pal.rim,
          emissiveIntensity: 0.4,
          roughness: 0.18,
          metalness: 0.85
        })
      );
      r.rotation.x = Math.PI / 2.6 + i * 0.4;
      r.rotation.y = i * 0.65;
      root.add(r);
      ribbons.push(r);
    }
  } else {
    // Home Core: Sculpted Glass Sphere + Twin Flowing Torus Ribbons + Orbiting Smooth Pearls
    coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.08, 48, 36),
      new THREE.MeshPhysicalMaterial({
        color: pal.key,
        emissive: pal.rim,
        emissiveIntensity: 0.42,
        roughness: 0.14,
        metalness: 0.7,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08
      })
    );
    root.add(coreMesh);

    const rb1 = makeSplineRibbon(1.92, 3, 0.28, 0.65);
    rb1.material.color.setHex(pal.key);
    rb1.material.emissive.setHex(pal.key);
    const rb2 = makeSplineRibbon(2.38, 4, 0.22, -0.52);
    rb2.material.color.setHex(pal.accent);
    rb2.material.emissive.setHex(pal.rim);
    root.add(rb1, rb2);
    ribbons.push(rb1, rb2);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pearl = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 24, 18),
        new THREE.MeshPhysicalMaterial({
          color: i % 2 === 0 ? pal.accent : 0xf8fafc,
          emissive: i % 2 === 0 ? pal.accent : pal.key,
          emissiveIntensity: 0.45,
          roughness: 0.12,
          metalness: 0.85,
          clearcoat: 1.0
        })
      );
      pearl.position.set(Math.cos(a) * 2.15, Math.sin(a * 2) * 0.48, Math.sin(a) * 2.15);
      root.add(pearl);
      capsules.push(pearl);
    }
  }

  let pointerX = 0;
  let pointerY = 0;
  let voiceState = 'speaking';

  const host = canvas.parentElement;
  if (host && !reducedMotion) {
    host.addEventListener('mousemove', (e) => {
      const rect = host.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    });
    host.addEventListener('mouseleave', () => { pointerX = 0; pointerY = 0; });
  }

  function resize() {
    const w = canvas.clientWidth || (host ? host.clientWidth : 420);
    const h = canvas.clientHeight || (host ? host.clientHeight : 320);
    if (w > 0 && h > 0) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }
  resize();
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resize).observe(host || canvas);
  } else {
    window.addEventListener('resize', resize);
  }

  let rafId = 0;
  const clock = new THREE.Clock();

  function tick() {
    if (!document.body.contains(canvas)) {
      renderer.dispose();
      return;
    }
    const t = reducedMotion ? 0.5 : clock.getElapsedTime();
    stars.rotation.y = t * 0.04;
    root.rotation.y = t * 0.28 + pointerX * 0.5;
    root.rotation.x = Math.sin(t * 0.35) * 0.1 + pointerY * 0.28;

    ribbons.forEach((r, idx) => {
      r.rotation.z = t * (idx % 2 === 0 ? 0.32 : -0.26);
    });

    if (mode === 'voice-ai') {
      const amp = voiceState === 'speaking' ? 1.85 : voiceState === 'thinking' ? 1.15 : 0.72;
      const spd = voiceState === 'speaking' ? 5.6 : voiceState === 'thinking' ? 3.2 : 1.9;
      capsules.forEach((c, idx) => {
        const s = 0.65 + Math.abs(Math.sin(t * spd + idx * 0.42)) * amp;
        c.scale.y = s;
      });
      if (coreMesh) {
        const pulse = 1 + Math.sin(t * 3.2) * 0.06;
        coreMesh.scale.setScalar(pulse);
      }
    } else if (coreMesh) {
      coreMesh.rotation.y = -t * 0.18;
    }

    const orbAngle = Math.sin(t * 0.22) * 0.4 + pointerX * 0.48;
    camera.position.x = Math.sin(orbAngle) * 6.3;
    camera.position.y = 1.25 - pointerY * 0.65;
    camera.position.z = Math.cos(orbAngle) * 6.3;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
    if (!reducedMotion) rafId = requestAnimationFrame(tick);
  }
  tick();

  const api = {
    setState(st) { voiceState = st; },
    destroy() { cancelAnimationFrame(rafId); renderer.dispose(); }
  };
  canvas._noraStage = api;
  return api;
}

export function initAllNora3DStages() {
  document.querySelectorAll('canvas[data-nora-3d]').forEach((el) => {
    mountNora3DStage(el, { mode: el.getAttribute('data-nora-3d') || 'home-core' });
  });
}

if (typeof window !== 'undefined') {
  window.initAllNora3DStages = initAllNora3DStages;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllNora3DStages);
  } else {
    initAllNora3DStages();
  }
}
