import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useAppPreferences } from '../../lib/quality';

interface StadiumHeroCanvas3DProps {
  homeColor?: string;
  awayColor?: string;
  onWebglFailed?: () => void;
}

const _targetCam = new THREE.Vector3();

function createHeroTurfTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const stripes = 14;
  const w = canvas.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#0E3328' : '#0A281F';
    ctx.fillRect(i * w, 0, w, canvas.height);
  }
  ctx.fillStyle = 'rgba(198,255,56,0.03)';
  for (let i = 0; i < 1800; i += 1) {
    ctx.fillRect((i * 89) % canvas.width, (i * 47) % canvas.height, 2, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export const StadiumHeroCanvas3D: React.FC<StadiumHeroCanvas3DProps> = ({
  homeColor = '#C6FF38',
  awayColor = '#00D9FF',
  onWebglFailed,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ nx: 0, ny: 0 });
  const { isSoftwareGl, prefersReducedMotion } = useAppPreferences();
  const failedRef = useRef(onWebglFailed);
  failedRef.current = onWebglFailed;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      failedRef.current?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(container.clientWidth || 1200, container.clientHeight || 640);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      failedRef.current?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#080D16');
    scene.fog = new THREE.FogExp2('#080D16', 0.024);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 1200) / Math.max(1, container.clientHeight || 640),
      0.5,
      140,
    );
    camera.position.set(0, 10.5, 22.5);
    camera.lookAt(0, 0.8, 0);

    const hemi = new THREE.HemisphereLight('#94A3B8', '#080D16', 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF7E0', 1.45);
    keyLight.position.set(14, 22, 12);
    scene.add(keyLight);

    const homeSpot = new THREE.PointLight(homeColor, 18, 42, 1.4);
    homeSpot.position.set(-14, 12, -8);
    scene.add(homeSpot);

    const awaySpot = new THREE.PointLight(awayColor, 18, 42, 1.4);
    awaySpot.position.set(14, 12, -8);
    scene.add(awaySpot);

    const disposables: Array<{ dispose: () => void }> = [envTex];

    // Pitch apron & mowed turf
    const apronGeo = new THREE.PlaneGeometry(76, 56);
    const apronMat = new THREE.MeshStandardMaterial({ color: '#080D16', roughness: 0.92, metalness: 0.08 });
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.05;
    scene.add(apron);
    disposables.push(apronGeo, apronMat);

    const turfTex = createHeroTurfTexture(renderer.capabilities.getMaxAnisotropy());
    const pitchGeo = new THREE.PlaneGeometry(24, 15.6);
    const pitchMat = new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.8, metalness: 0.05 });
    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    scene.add(pitch);
    disposables.push(turfTex, pitchGeo, pitchMat);

    // Glowing pitch lines
    const halfL = 12;
    const halfW = 7.8;
    const pts: number[] = [];
    const yL = 0.02;
    const seg = (x1: number, z1: number, x2: number, z2: number) => pts.push(x1, yL, z1, x2, yL, z2);
    const rect = (x1: number, z1: number, x2: number, z2: number) => {
      seg(x1, z1, x2, z1);
      seg(x2, z1, x2, z2);
      seg(x2, z2, x1, z2);
      seg(x1, z2, x1, z1);
    };
    rect(-halfL, -halfW, halfL, halfW);
    seg(0, -halfW, 0, halfW);
    rect(-halfL, -4.1, -halfL + 3.4, 4.1);
    rect(halfL - 3.4, -4.1, halfL, 4.1);
    for (let i = 0; i < 48; i += 1) {
      const a1 = (i / 48) * Math.PI * 2;
      const a2 = ((i + 1) / 48) * Math.PI * 2;
      seg(Math.cos(a1) * 2.1, Math.sin(a1) * 2.1, Math.cos(a2) * 2.1, Math.sin(a2) * 2.1);
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: '#C6FF38', transparent: true, opacity: 0.68 });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    scene.add(lines);
    disposables.push(lineGeo, lineMat);

    // Procedural Stadium Stand Silhouettes (ring around pitch)
    const standMat = new THREE.MeshStandardMaterial({ color: '#0F1A2B', roughness: 0.72, metalness: 0.25 });
    const rimMat = new THREE.MeshBasicMaterial({ color: '#00D9FF', transparent: true, opacity: 0.32 });
    const northStandGeo = new THREE.BoxGeometry(27, 3.6, 4.2);
    const northStand = new THREE.Mesh(northStandGeo, standMat);
    northStand.position.set(0, 1.8, -11.4);
    scene.add(northStand);

    const roofRimGeo = new THREE.BoxGeometry(27.2, 0.14, 0.2);
    const roofRim = new THREE.Mesh(roofRimGeo, rimMat);
    roofRim.position.set(0, 3.65, -9.3);
    scene.add(roofRim);

    const westStandGeo = new THREE.BoxGeometry(3.8, 3.2, 19);
    const westStand = new THREE.Mesh(westStandGeo, standMat);
    westStand.position.set(-16.2, 1.6, 0);
    scene.add(westStand);

    const eastStand = new THREE.Mesh(westStandGeo, standMat);
    eastStand.position.set(16.2, 1.6, 0);
    scene.add(eastStand);

    disposables.push(standMat, rimMat, northStandGeo, roofRimGeo, westStandGeo);

    // 4 Corner Floodlight Towers + Soft Beams
    const towerGeo = new THREE.CylinderGeometry(0.14, 0.24, 9.2, 8);
    const towerMat = new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.65, roughness: 0.35 });
    const bankGeo = new THREE.BoxGeometry(1.4, 0.75, 0.35);
    const bankMat = new THREE.MeshBasicMaterial({ color: '#F8FAFC' });
    const beamGeo = new THREE.ConeGeometry(4.5, 13, 18, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#C6FF38',
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(towerGeo, towerMat, bankGeo, bankMat, beamGeo, beamMat);

    const towerCoords: Array<[number, number]> = [
      [-15.2, -10.8],
      [15.2, -10.8],
      [-15.2, 10.2],
      [15.2, 10.2],
    ];
    towerCoords.forEach(([tx, tz]) => {
      const grp = new THREE.Group();
      grp.position.set(tx, 0, tz);
      const pole = new THREE.Mesh(towerGeo, towerMat);
      pole.position.y = 4.6;
      const bank = new THREE.Mesh(bankGeo, bankMat);
      bank.position.y = 9.2;
      bank.lookAt(0, 0, 0);
      grp.add(pole, bank);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(tx > 0 ? -2.2 : 2.2, 4.4, tz > 0 ? -1.8 : 1.8);
      beam.rotation.z = tx > 0 ? 0.55 : -0.55;
      beam.rotation.x = tz > 0 ? -0.45 : 0.45;
      grp.add(beam);
      scene.add(grp);
    });

    // Subtle floating floodlight dust motes (single Points call)
    const count = 90;
    const dustPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      dustPositions[i * 3] = ((i * 73) % 280) / 10 - 14;
      dustPositions[i * 3 + 1] = ((i * 37) % 90) / 10 + 0.6;
      dustPositions[i * 3 + 2] = ((i * 53) % 180) / 10 - 9;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: '#C6FF38',
      size: 0.11,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);
    disposables.push(dustGeo, dustMat);

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerRef.current.nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      pointerRef.current.ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1200;
      const h = Math.max(1, container.clientHeight || 640);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let alive = true;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!alive) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (!alive) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      if (!prefersReducedMotion) {
        dust.rotation.y = elapsed * 0.025;
        const swayX = Math.sin(elapsed * 0.28) * 1.4 + pointerRef.current.nx * 2.8;
        const swayY = 10.2 - pointerRef.current.ny * 1.2;
        _targetCam.set(swayX, swayY, 22.2);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCam.x, 3.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCam.y, 3.2, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCam.z, 3.2, dt);
        camera.lookAt(0, 0.6, 0);
      }

      renderer.render(scene, camera);

      if (prefersReducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      alive = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [homeColor, awayColor, isSoftwareGl, prefersReducedMotion]);

  return <div ref={mountRef} className="w-full h-full" aria-hidden="true" />;
};
