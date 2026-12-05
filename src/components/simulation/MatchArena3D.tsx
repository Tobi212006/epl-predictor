import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { SimFrame } from '../../engine/matchSimulator';
import { areKitColorsClose, liftHexLuminance } from '../common/FootballMotifs';
import { PITCH_LENGTH_3D, PITCH_WIDTH_3D, canonicalToWorld3D } from '../pitch/pitchCoords';

export type ArenaCameraPreset = 'broadcast' | 'overhead' | 'isometric' | 'touchline' | 'behind_goal';

export const ARENA_CAMERAS: Record<ArenaCameraPreset, { label: string; position: [number, number, number]; target: [number, number, number] }> = {
  broadcast: { label: 'Broadcast', position: [0, 14.5, 19.2], target: [0, 0, 0] },
  overhead: { label: 'Tactical Overhead', position: [0, 23.5, 0.2], target: [0, 0, 0] },
  isometric: { label: 'Isometric', position: [15.5, 13.5, 15.5], target: [0, 0, 0] },
  touchline: { label: 'Touchline', position: [-6, 4.2, 12.2], target: [2, 0.5, 0] },
  behind_goal: { label: 'Behind Goal', position: [-18.5, 5.2, 0], target: [4, 0.4, 0] },
};

interface MatchArena3DProps {
  frame: SimFrame;
  homeColor: string;
  awayColor: string;
  cameraPreset: ArenaCameraPreset;
  cameraTick: number;
  isSoftwareGl: boolean;
  onWebglLost: () => void;
}

const _vPos = new THREE.Vector3();
const _vTar = new THREE.Vector3();
const _vOut = new THREE.Vector3();

function createArenaTurfTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const stripes = 12;
  const sw = canvas.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#124D3A' : '#0E3F2F';
    ctx.fillRect(i * sw, 0, sw, canvas.height);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  for (let i = 0; i < 2000; i += 1) {
    ctx.fillRect((i * 83) % canvas.width, (i * 59) % canvas.height, 2, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function ArenaEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    pmrem.dispose();
    return () => {
      env.dispose();
      scene.environment = null;
    };
  }, [gl, scene]);
  return null;
}

function StadiumPitchMesh() {
  const { gl } = useThree();
  const turfTex = useMemo(() => createArenaTurfTexture(gl.capabilities.getMaxAnisotropy()), [gl]);
  useEffect(() => () => turfTex.dispose(), [turfTex]);

  const halfL = PITCH_LENGTH_3D / 2;
  const halfW = PITCH_WIDTH_3D / 2;
  const linesGeo = useMemo(() => {
    const pts: number[] = [];
    const yL = 0.016;
    const addSeg = (x1: number, z1: number, x2: number, z2: number) => pts.push(x1, yL, z1, x2, yL, z2);
    const addRect = (x1: number, z1: number, x2: number, z2: number) => {
      addSeg(x1, z1, x2, z1);
      addSeg(x2, z1, x2, z2);
      addSeg(x2, z2, x1, z2);
      addSeg(x1, z2, x1, z1);
    };
    addRect(-halfL, -halfW, halfL, halfW);
    addSeg(0, -halfW, 0, halfW);
    addRect(-halfL, -4.03, -halfL + 3.3, 4.03);
    addRect(halfL - 3.3, -4.03, halfL, 4.03);
    addRect(-halfL, -1.83, -halfL + 1.1, 1.83);
    addRect(halfL - 1.1, -1.83, halfL, 1.83);
    for (let i = 0; i < 48; i += 1) {
      const a1 = (i / 48) * Math.PI * 2;
      const a2 = ((i + 1) / 48) * Math.PI * 2;
      addSeg(Math.cos(a1) * 1.83, Math.sin(a1) * 1.83, Math.cos(a2) * 1.83, Math.sin(a2) * 1.83);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, [halfL, halfW]);

  useEffect(() => () => linesGeo.dispose(), [linesGeo]);

  return (
    <group>
      {/* Stadium perimeter bowl stands */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
        <planeGeometry args={[52, 36]} />
        <meshStandardMaterial color="#080D16" roughness={0.95} metalness={0.05} />
      </mesh>
      <mesh position={[0, 1.4, -halfW - 3.4]}>
        <boxGeometry args={[28, 2.8, 3.4]} />
        <meshStandardMaterial color="#0F1A2B" roughness={0.78} metalness={0.22} />
      </mesh>
      <mesh position={[0, 1.4, halfW + 3.4]}>
        <boxGeometry args={[28, 2.8, 3.4]} />
        <meshStandardMaterial color="#0F1A2B" roughness={0.78} metalness={0.22} />
      </mesh>
      <mesh position={[-halfL - 3.6, 1.4, 0]}>
        <boxGeometry args={[3.4, 2.8, 20]} />
        <meshStandardMaterial color="#0F1A2B" roughness={0.78} metalness={0.22} />
      </mesh>
      <mesh position={[halfL + 3.6, 1.4, 0]}>
        <boxGeometry args={[3.4, 2.8, 20]} />
        <meshStandardMaterial color="#0F1A2B" roughness={0.78} metalness={0.22} />
      </mesh>

      {/* Main mowed pitch */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[PITCH_LENGTH_3D, PITCH_WIDTH_3D]} />
        <meshStandardMaterial map={turfTex} roughness={0.82} metalness={0.04} />
      </mesh>

      {/* Markings */}
      <lineSegments geometry={linesGeo}>
        <lineBasicMaterial color="#E2F8E9" transparent opacity={0.92} />
      </lineSegments>

      {/* Goals */}
      {[-1, 1].map((side) => {
        const gx = side * halfL;
        return (
          <group key={side} position={[gx, 0, 0]}>
            <mesh position={[0, 0.36, -0.74]}>
              <cylinderGeometry args={[0.035, 0.035, 0.72, 10]} />
              <meshStandardMaterial color="#F4F7FA" roughness={0.25} metalness={0.75} />
            </mesh>
            <mesh position={[0, 0.36, 0.74]}>
              <cylinderGeometry args={[0.035, 0.035, 0.72, 10]} />
              <meshStandardMaterial color="#F4F7FA" roughness={0.25} metalness={0.75} />
            </mesh>
            <mesh position={[0, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.035, 0.035, 1.5, 10]} />
              <meshStandardMaterial color="#F4F7FA" roughness={0.25} metalness={0.75} />
            </mesh>
            <mesh position={[side * 0.25, 0.36, 0]}>
              <boxGeometry args={[0.5, 0.7, 1.46]} />
              <meshBasicMaterial color="#CBD5E1" wireframe transparent opacity={0.28} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

const ArenaPlayerFigure: React.FC<{
  targetX: number;
  targetZ: number;
  color: string;
  isGk: boolean;
}> = ({ targetX, targetZ, color, isGk }) => {
  const grpRef = useRef<THREE.Group>(null);
  const ready = useRef(false);

  useFrame((_, delta) => {
    const grp = grpRef.current;
    if (!grp) return;
    if (!ready.current) {
      grp.position.set(targetX, 0, targetZ);
      ready.current = true;
      return;
    }
    const dt = Math.min(0.05, delta);
    grp.position.x = THREE.MathUtils.damp(grp.position.x, targetX, 7.5, dt);
    grp.position.z = THREE.MathUtils.damp(grp.position.z, targetZ, 7.5, dt);
  });

  const kitHex = isGk ? '#F59E0B' : color;

  return (
    <group ref={grpRef}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
        <circleGeometry args={[0.38, 18]} />
        <meshBasicMaterial color="#02050A" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]}>
        <ringGeometry args={[0.28, 0.35, 22]} />
        <meshBasicMaterial color={kitHex} transparent opacity={0.85} />
      </mesh>
      {/* Boots */}
      <mesh position={[-0.08, 0.06, 0]}>
        <boxGeometry args={[0.1, 0.11, 0.14]} />
        <meshStandardMaterial color="#0B1120" roughness={0.65} />
      </mesh>
      <mesh position={[0.08, 0.06, 0]}>
        <boxGeometry args={[0.1, 0.11, 0.14]} />
        <meshStandardMaterial color="#0B1120" roughness={0.65} />
      </mesh>
      {/* Shorts & Jersey */}
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.2, 0.16, 0.24, 16]} />
        <meshStandardMaterial color={kitHex} roughness={0.42} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.43, 0]}>
        <sphereGeometry args={[0.11, 14, 14]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.35} />
      </mesh>
    </group>
  );
};

const ArenaBall: React.FC<{ targetX: number; targetY: number; targetZ: number }> = ({
  targetX,
  targetY,
  targetZ,
}) => {
  const ballRef = useRef<THREE.Mesh>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const ready = useRef(false);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    if (ballRef.current) {
      if (!ready.current) {
        ballRef.current.position.set(targetX, 0.16 + targetY, targetZ);
        ready.current = true;
      } else {
        ballRef.current.position.x = THREE.MathUtils.damp(ballRef.current.position.x, targetX, 11, dt);
        ballRef.current.position.y = THREE.MathUtils.damp(ballRef.current.position.y, 0.16 + targetY, 11, dt);
        ballRef.current.position.z = THREE.MathUtils.damp(ballRef.current.position.z, targetZ, 11, dt);
        ballRef.current.rotation.x += dt * 4.5;
        ballRef.current.rotation.z += dt * 3.2;
      }
    }
    if (shadowRef.current && ballRef.current) {
      shadowRef.current.position.x = ballRef.current.position.x;
      shadowRef.current.position.z = ballRef.current.position.z;
    }
  });

  return (
    <group>
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[targetX, 0.02, targetZ]}>
        <circleGeometry args={[0.24, 16]} />
        <meshBasicMaterial color="#02050A" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      <mesh ref={ballRef} position={[targetX, 0.16 + targetY, targetZ]}>
        <icosahedronGeometry args={[0.16, 1]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#C6FF38" emissiveIntensity={0.22} roughness={0.28} metalness={0.12} />
      </mesh>
    </group>
  );
};

const ArenaCameraRig: React.FC<{
  preset: ArenaCameraPreset;
  cameraTick: number;
  isSoftwareGl: boolean;
}> = ({ preset, cameraTick, isSoftwareGl }) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const animating = useRef(true);

  useEffect(() => {
    animating.current = true;
  }, [preset, cameraTick]);

  useFrame((_, delta) => {
    if (!animating.current || !controlsRef.current) return;
    const cfg = ARENA_CAMERAS[preset];
    _vPos.set(...cfg.position);
    _vTar.set(...cfg.target);
    const dt = Math.min(0.05, delta);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, _vPos.x, 4.4, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _vPos.y, 4.4, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _vPos.z, 4.4, dt);

    const t = controlsRef.current.target;
    _vOut.set(
      THREE.MathUtils.damp(t.x, _vTar.x, 4.4, dt),
      THREE.MathUtils.damp(t.y, _vTar.y, 4.4, dt),
      THREE.MathUtils.damp(t.z, _vTar.z, 4.4, dt),
    );
    controlsRef.current.target.copy(_vOut);
    controlsRef.current.update();

    if (camera.position.distanceTo(_vPos) < 0.05 && t.distanceTo(_vTar) < 0.05) {
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      minDistance={6}
      maxDistance={32}
      minPolarAngle={0.05}
      maxPolarAngle={Math.PI / 2.1}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
};

export const MatchArena3D: React.FC<MatchArena3DProps> = ({
  frame,
  homeColor,
  awayColor,
  cameraPreset,
  cameraTick,
  isSoftwareGl,
  onWebglLost,
}) => {
  const safeHome = liftHexLuminance(homeColor, 0.22);
  const rawAway = liftHexLuminance(awayColor, 0.22);
  const safeAway = areKitColorsClose(safeHome, rawAway)
    ? areKitColorsClose(safeHome, '#00D9FF')
      ? '#EF4444'
      : '#00D9FF'
    : rawAway;

  const [bx, bz] = canonicalToWorld3D(frame.ball.x, frame.ball.y, false);

  return (
    <div className="w-full h-full rounded-xl overflow-hidden bg-[#080D16]">
      <Canvas
        dpr={isSoftwareGl ? 1 : [1, 1.75]}
        camera={{ position: ARENA_CAMERAS.broadcast.position, fov: 42, near: 0.2, far: 130 }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            onWebglLost();
          });
        }}
      >
        <color attach="background" args={['#080D16']} />
        <fog attach="fog" args={['#080D16', 28, 66]} />

        <ArenaEnvironment />
        <hemisphereLight args={['#94A3B8', '#0C2D22', 0.92]} />
        <directionalLight position={[12, 20, 10]} intensity={1.55} color="#FFF7E2" />
        <directionalLight position={[-14, 12, -10]} intensity={0.62} color="#00D9FF" />

        <StadiumPitchMesh />

        {frame.players.map((p) => {
          const [wx, wz] = canonicalToWorld3D(p.x, p.y, false);
          return (
            <ArenaPlayerFigure
              key={p.id}
              targetX={wx}
              targetZ={wz}
              color={p.side === 'home' ? safeHome : safeAway}
              isGk={p.role === 'GK'}
            />
          );
        })}

        <ArenaBall targetX={bx} targetY={frame.ball.z} targetZ={bz} />

        <ArenaCameraRig preset={cameraPreset} cameraTick={cameraTick} isSoftwareGl={isSoftwareGl} />
      </Canvas>
    </div>
  );
};

export const MatchArena2DFallback: React.FC<{
  frame: SimFrame;
  homeColor: string;
  awayColor: string;
}> = ({ frame, homeColor, awayColor }) => {
  const safeHome = liftHexLuminance(homeColor, 0.22);
  const rawAway = liftHexLuminance(awayColor, 0.22);
  const safeAway = areKitColorsClose(safeHome, rawAway) ? '#00D9FF' : rawAway;

  return (
    <svg viewBox="0 0 1050 680" className="w-full h-full rounded-xl bg-[#080D16]" role="img" aria-label="2D Match Simulation Arena Fallback">
      <rect x="0" y="0" width="1050" height="680" fill="#080D16" rx="14" />
      <rect x="45" y="40" width="960" height="600" fill="#103D2F" stroke="#8CE4BD" strokeWidth="2.5" />
      <line x1="525" y1="40" x2="525" y2="640" stroke="#8CE4BD" strokeWidth="2" />
      <circle cx="525" cy="340" r="78" fill="none" stroke="#8CE4BD" strokeWidth="2" />
      <rect x="45" y="165" width="145" height="350" fill="none" stroke="#8CE4BD" strokeWidth="2" />
      <rect x="860" y="165" width="145" height="350" fill="none" stroke="#8CE4BD" strokeWidth="2" />

      {frame.players.map((p) => {
        const px = 45 + (p.x / 100) * 960;
        const py = 40 + (p.y / 100) * 600;
        const fill = p.role === 'GK' ? '#F59E0B' : p.side === 'home' ? safeHome : safeAway;
        return (
          <g key={p.id} transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)})`}>
            <circle r="14" fill="#0F1A2B" stroke={fill} strokeWidth="3" />
            <text textAnchor="middle" dy="4" fill="#F4F7FA" fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight="700">
              {p.shirtNumber}
            </text>
          </g>
        );
      })}

      <circle
        cx={45 + (frame.ball.x / 100) * 960}
        cy={40 + (frame.ball.y / 100) * 600}
        r={7 + frame.ball.z * 2}
        fill="#FFFFFF"
        stroke="#C6FF38"
        strokeWidth="2.5"
      />
    </svg>
  );
};
