/**
 * Nora 5.0 Restrained 3D Orbital Star Stage (Hero & Spotlight Only)
 * Smooth concave 4-point emblem + orbital paths on deep #111318 neutral backdrop
 * with ONE primary Discord indigo accent (#5865F2) and prefers-reduced-motion support.
 */
import * as THREE from '/vendor/three/three.module.js';

function create4PointStarShape(outerR, innerR) {
    const shape = new THREE.Shape();
    shape.moveTo(0, outerR);
    shape.quadraticCurveTo(innerR, innerR, outerR, 0);
    shape.quadraticCurveTo(innerR, -innerR, 0, -outerR);
    shape.quadraticCurveTo(-innerR, -innerR, -outerR, 0);
    shape.quadraticCurveTo(-innerR, innerR, 0, outerR);
    return shape;
}

function mountFallbackSvg(host) {
    host.innerHTML = ''
        + '<div style="width:100%;height:100%;display:grid;place-items:center;padding:24px;">'
        + '  <svg viewBox="0 0 220 220" width="176" height="176" aria-hidden="true">'
        + '    <ellipse cx="110" cy="110" rx="88" ry="28" transform="rotate(-18 110 110)" fill="none" stroke="#5865F2" stroke-opacity="0.45" stroke-width="2.5"/>'
        + '    <ellipse cx="110" cy="110" rx="74" ry="24" transform="rotate(22 110 110)" fill="none" stroke="#94a3b8" stroke-opacity="0.3" stroke-width="2"/>'
        + '    <path d="M110 20C121 78 142 99 200 110C142 121 121 142 110 200C99 142 78 121 20 110C78 99 99 78 110 20Z" fill="#5865F2"/>'
        + '  </svg>'
        + '</div>';
}

function initAuroraStage(host) {
    if (!host || host._auroraMounted) return;
    host._auroraMounted = true;

    const mode = host.getAttribute('data-nora-star') || 'hero';
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (_) {
        mountFallbackSvg(host);
        return;
    }

    const width = Math.max(240, host.clientWidth || 420);
    const height = Math.max(220, host.clientHeight || 340);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 5.4);

    scene.add(new THREE.AmbientLight(0xdbeafe, 0.85));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(3, 4, 5);
    scene.add(keyLight);

    const brandLight = new THREE.PointLight(0x5865f2, 20, 20);
    brandLight.position.set(-2.5, 1.5, 3.5);
    scene.add(brandLight);

    const cluster = new THREE.Group();
    scene.add(cluster);

    const starShape = create4PointStarShape(1.38, 0.32);
    const starGeom = new THREE.ExtrudeGeometry(starShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelSegments: 8,
        steps: 1,
        bevelSize: 0.1,
        bevelThickness: 0.12,
        curveSegments: 32
    });
    starGeom.center();

    const starMesh = new THREE.Mesh(
        starGeom,
        new THREE.MeshPhysicalMaterial({
            color: 0x5865f2,
            emissive: 0x2c3488,
            emissiveIntensity: 0.3,
            metalness: 0.25,
            roughness: 0.22,
            clearcoat: 0.85,
            clearcoatRoughness: 0.14
        })
    );
    cluster.add(starMesh);

    const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(1.88, 0.032, 20, 96),
        new THREE.MeshStandardMaterial({ color: 0x5865f2, roughness: 0.3, metalness: 0.5 })
    );
    ring1.rotation.set(1.06, 0.32, 0.18);
    cluster.add(ring1);

    const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(1.52, 0.022, 20, 96),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.4 })
    );
    ring2.rotation.set(0.6, -0.52, -0.3);
    cluster.add(ring2);

    if (mode === 'hero') {
        const positions = new Float32Array(56 * 3);
        for (let i = 0; i < 56; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 12;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 8;
            positions[i * 3 + 2] = -2.5 - Math.random() * 5;
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.045, transparent: true, opacity: 0.55 })));
    }

    let pointerX = 0;
    let pointerY = 0;
    host.addEventListener('pointermove', (e) => {
        const rect = host.getBoundingClientRect();
        pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 0.4;
        pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 0.25;
    });

    window.addEventListener('resize', () => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        if (w > 20 && h > 20) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h, false);
        }
    });

    const clock = new THREE.Clock();
    function renderFrame() {
        const t = reduced ? 0 : clock.getElapsedTime() * 0.45;
        starMesh.rotation.y = 0.3 + t * 0.75 + pointerX;
        starMesh.rotation.x = 0.18 + Math.sin(t * 0.6) * 0.1 - pointerY;
        ring1.rotation.z = t * 0.45;
        ring2.rotation.z = -t * 0.55;
        cluster.position.y = Math.sin(t * 0.9) * 0.06;
        renderer.render(scene, camera);
        if (!reduced) requestAnimationFrame(renderFrame);
    }
    renderFrame();
}

function bootAllStages() {
    document.querySelectorAll('[data-nora-star]').forEach(initAuroraStage);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAllStages);
} else {
    bootAllStages();
}
