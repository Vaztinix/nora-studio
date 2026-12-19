/**
 * Nora 5.0 Spatial 3D Stage Director (Three.js ESM)
 * Mounts true multi-angle, lit 3D WebGL stages onto any <canvas data-nora-3d="..."> element.
 * Modes: 'home-core', 'voice-ai', 'privacy-vault', 'dashboard-orb', 'games-arena', 'status-pulsar'
 */
import * as THREE from '/vendor/three/three.module.js';

const ACTIVE_STAGES = new WeakMap();

function parseColorHex(v, fallback) {
  try { return new THREE.Color(v || fallback); } catch (_) { return new THREE.Color(fallback); }
}

function buildVoiceGroup(scene, state = 'speaking') {
  const g = new THREE.Group();
  const palette = state === 'listening'
    ? { c1: 0x38bdf8, c2: 0x0ea5e9, speed: 0.7 }
    : state === 'thinking'
      ? { c1: 0xa78bfa, c2: 0x5e6ad2, speed: 1.55 }
      : { c1: 0x4cb782, c2: 0x38bdf8, speed: 1.15 };

  // Sculpted crystalline inner core
  const coreGeo = new THREE.IcosahedronGeometry(1.18, 1);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x101726,
    emissive: palette.c1,
    emissiveIntensity: 0.22,
    metalness: 0.75,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    flatShading: true
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  g.add(core);

  // Inner wireframe cage for crisp faceted rim geometry
  const wireMat = new THREE.MeshBasicMaterial({ color: palette.c1, wireframe: true, transparent: true, opacity: 0.36 });
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.22, 1), wireMat);
  g.add(wire);

  // 3 sculpted spatial audio torus rings tilted along distinct planes
  const rings = [];
  [[1.85, 0.032, palette.c1, 0.65, 0.35, 0.2],
   [2.25, 0.024, palette.c2, -0.82, 0.55, -0.35],
   [2.65, 0.018, 0xffffff, 1.15, -0.3, 0.6]].forEach(([r, tube, col, rx, ry, rz]) => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(r, tube, 20, 96),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.85, transparent: true, opacity: col === 0xffffff ? 0.35 : 0.88 })
    );
    mesh.rotation.set(rx, ry, rz);
    g.add(mesh);
    rings.push(mesh);
  });

  // 28 sculpted 3D radial waveform bars orbiting around equator
  const waveBars = [];
  const barCount = 28;
  const barGeo = new THREE.BoxGeometry(0.11, 1, 0.11);
  for (let i = 0; i < barCount; i++) {
    const angle = (i / barCount) * Math.PI * 2;
    const mat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? palette.c1 : palette.c2,
      emissive: i % 2 === 0 ? palette.c1 : palette.c2,
      emissiveIntensity: 0.45,
      metalness: 0.7,
      roughness: 0.22
    });
    const m = new THREE.Mesh(barGeo, mat);
    const radius = 2.02;
    m.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    m.rotation.y = -angle;
    g.add(m);
    waveBars.push({ mesh: m, idx: i, angle });
  }

  scene.add(g);
  return {
    group: g,
    update(t, ptr, curState) {
      const s = curState || state;
      const mult = s === 'thinking' ? 1.85 : s === 'speaking' ? 1.3 : 0.72;
      const targetColor = s === 'listening' ? 0x38bdf8 : s === 'thinking' ? 0xa78bfa : 0x4cb782;
      coreMat.emissive.lerp(parseColorHex(targetColor, 0x38bdf8), 0.08);
      wireMat.color.lerp(parseColorHex(targetColor, 0x38bdf8), 0.08);

      core.rotation.y = t * 0.45 * mult;
      core.rotation.x = Math.sin(t * 0.5) * 0.25;
      wire.rotation.copy(core.rotation);
      const breath = 1 + Math.sin(t * 2.4 * mult) * (s === 'speaking' ? 0.075 : 0.035);
      core.scale.setScalar(breath);

      rings[0].rotation.z += 0.008 * mult;
      rings[1].rotation.x += 0.006 * mult;
      rings[2].rotation.y -= 0.005 * mult;

      for (const b of waveBars) {
        const amp = s === 'speaking'
          ? 0.45 + Math.abs(Math.sin(t * 4.2 + b.idx * 0.55) * Math.cos(t * 2.1 - b.idx * 0.3)) * 1.35
          : s === 'thinking'
            ? 0.35 + Math.pow(0.5 + 0.5 * Math.sin(t * 5.2 - b.idx * 0.45), 2) * 0.95
            : 0.28 + Math.abs(Math.sin(t * 2.2 + b.idx * 0.35)) * 0.42;
        b.mesh.scale.y = amp;
        b.mesh.material.emissive.lerp(parseColorHex(targetColor, 0x38bdf8), 0.08);
      }

      g.rotation.y += (ptr.x * 0.48 - g.rotation.y) * 0.05;
      g.rotation.x += (ptr.y * 0.28 - g.rotation.x) * 0.05;
    }
  };
}

function buildHomeCoreGroup(scene) {
  const g = new THREE.Group();

  // Tilted starfield ring + planetary horizon rim + faceted Nora monolith stack
  const starGeo = new THREE.BufferGeometry();
  const starVerts = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) {
    starVerts[i * 3] = (Math.sin(i * 12.9898) * 14);
    starVerts[i * 3 + 1] = (Math.cos(i * 78.233) * 8);
    starVerts[i * 3 + 2] = -2 - ((i * 37) % 10);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starVerts, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xbfe7ff, size: 0.045, transparent: true, opacity: 0.72 }));
  scene.add(stars);

  const jewel = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.15, 0),
    new THREE.MeshPhysicalMaterial({ color: 0x162238, emissive: 0x5e6ad2, emissiveIntensity: 0.35, metalness: 0.85, roughness: 0.14, clearcoat: 1, flatShading: true })
  );
  g.add(jewel);

  const cage = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.55, 0),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.28 })
  );
  g.add(cage);

  const halo1 = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.025, 18, 96),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.65, metalness: 0.9, roughness: 0.2 })
  );
  halo1.rotation.set(1.1, 0.25, 0.3);
  g.add(halo1);

  const halo2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.55, 0.018, 18, 96),
    new THREE.MeshStandardMaterial({ color: 0x4cb782, emissive: 0x4cb782, emissiveIntensity: 0.5, metalness: 0.9, roughness: 0.25 })
  );
  halo2.rotation.set(-0.7, 0.6, 0.15);
  g.add(halo2);

  // Orbiting node satellites
  const sats = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: i % 2 === 0 ? 0x38bdf8 : 0x5e6ad2, emissiveIntensity: 0.7, metalness: 0.8, roughness: 0.2 })
    );
    g.add(m);
    sats.push({ mesh: m, offset: (i / 6) * Math.PI * 2, radius: 2.3 + (i % 2) * 0.35 });
  }

  scene.add(g);
  return {
    group: g,
    update(t, ptr) {
      jewel.rotation.y = t * 0.42;
      jewel.rotation.z = Math.sin(t * 0.35) * 0.22;
      cage.rotation.y = -t * 0.22;
      halo1.rotation.z = t * 0.26;
      halo2.rotation.y = -t * 0.19;
      stars.rotation.y = t * 0.025;
      for (const s of sats) {
        const a = t * 0.75 + s.offset;
        s.mesh.position.set(Math.cos(a) * s.radius, Math.sin(a * 1.4) * 0.45, Math.sin(a) * s.radius);
        s.mesh.rotation.x += 0.02;
        s.mesh.rotation.y += 0.02;
      }
      g.rotation.y += (ptr.x * 0.55 - g.rotation.y) * 0.05;
      g.rotation.x += (ptr.y * 0.32 - g.rotation.x) * 0.05;
    }
  };
}

function buildVaultGroup(scene) {
  const g = new THREE.Group();
  // Shielded layered hexagons + translucent vault monolith
  const plates = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5 - i * 0.24, 1.5 - i * 0.24, 0.14, 6),
      new THREE.MeshPhysicalMaterial({
        color: i === 0 ? 0x0f172a : 0x16293d,
        emissive: i % 2 === 0 ? 0x4cb782 : 0x38bdf8,
        emissiveIntensity: 0.25 + i * 0.08,
        metalness: 0.85,
        roughness: 0.18,
        transparent: true,
        opacity: 0.92
      })
    );
    m.rotation.x = Math.PI / 2;
    m.position.z = (i - 1.5) * 0.38;
    g.add(m);
    plates.push(m);
  }
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.026, 16, 80),
    new THREE.MeshStandardMaterial({ color: 0x4cb782, emissive: 0x4cb782, emissiveIntensity: 0.65 })
  );
  ring.rotation.set(0.4, 0.5, 0);
  g.add(ring);
  scene.add(g);
  return {
    group: g,
    update(t, ptr) {
      plates.forEach((p, idx) => {
        p.rotation.y = Math.sin(t * 0.6 + idx * 0.4) * 0.35 + t * (idx % 2 === 0 ? 0.22 : -0.18);
      });
      ring.rotation.y = -t * 0.35;
      g.rotation.y += (ptr.x * 0.6 + Math.sin(t * 0.4) * 0.25 - g.rotation.y) * 0.05;
      g.rotation.x += (ptr.y * 0.35 - g.rotation.x) * 0.05;
    }
  };
}

export function mountNora3DStage(canvas, options = {}) {
  if (!canvas || typeof WebGLRenderingContext === 'undefined') return null;
  if (ACTIVE_STAGES.has(canvas)) return ACTIVE_STAGES.get(canvas);

  const mode = options.mode || canvas.dataset.nora3d || 'home-core';
  let voiceState = options.voiceState || canvas.dataset.voiceState || 'speaking';

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (_) {
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
  camera.position.set(0, 0.4, 6.2);

  // Studio 3-point + rim lighting
  scene.add(new THREE.AmbientLight(0xdbeafe, 0.55));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
  keyLight.position.set(-4, 5, 6);
  scene.add(keyLight);

  const rimCyan = new THREE.PointLight(0x38bdf8, 4.5, 20);
  rimCyan.position.set(4.5, 2.5, -2.5);
  scene.add(rimCyan);

  const rimIris = new THREE.PointLight(0x5e6ad2, 3.8, 20);
  rimIris.position.set(-4.5, -2.5, 2.5);
  scene.add(rimIris);

  const stageModel = mode === 'voice-ai'
    ? buildVoiceGroup(scene, voiceState)
    : mode === 'privacy-vault'
      ? buildVaultGroup(scene)
      : buildHomeCoreGroup(scene);

  const pointer = { x: 0, y: 0 };
  const onPointerMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };
  canvas.addEventListener('pointermove', onPointerMove, { passive: true });

  const resize = () => {
    const w = canvas.clientWidth || canvas.parentElement?.clientWidth || 640;
    const h = canvas.clientHeight || canvas.parentElement?.clientHeight || 360;
    if (w > 0 && h > 0) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  };
  resize();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

  const clock = new THREE.Clock();
  let rafId = 0;
  let visible = true;
  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(entries => { visible = entries.some(en => en.isIntersecting); }, { threshold: 0.05 })
    : null;
  if (io) io.observe(canvas);

  const animate = () => {
    rafId = requestAnimationFrame(animate);
    if (!visible || document.hidden) return;
    const t = clock.getElapsedTime();
    // Subtle multi-angle orbiting camera drift
    camera.position.x = Math.sin(t * 0.28) * 0.55 + pointer.x * 0.35;
    camera.position.y = 0.35 + Math.cos(t * 0.22) * 0.22 - pointer.y * 0.25;
    camera.lookAt(0, 0, 0);
    stageModel.update(t, pointer, voiceState);
    renderer.render(scene, camera);
  };
  animate();

  const api = {
    setVoiceState(next) { voiceState = next; },
    destroy() {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onPointerMove);
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      renderer.dispose();
      ACTIVE_STAGES.delete(canvas);
    }
  };
  ACTIVE_STAGES.set(canvas, api);
  return api;
}

export function initAllNora3DStages() {
  document.querySelectorAll('canvas[data-nora-3d]').forEach(c => mountNora3DStage(c));
}

if (typeof window !== 'undefined') {
  window.Nora3DStage = { mountNora3DStage, initAllNora3DStages };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllNora3DStages);
  } else {
    initAllNora3DStages();
  }
}
