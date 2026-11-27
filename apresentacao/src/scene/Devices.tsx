import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { screens } from "./registry";

/** Retângulo arredondado como Shape (para corpo e vidro do celular). */
function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

const aluminum = new THREE.MeshStandardMaterial({ color: "#c3c8cb", metalness: 1, roughness: 0.3 });
const aluminumDark = new THREE.MeshStandardMaterial({ color: "#9ea4a7", metalness: 1, roughness: 0.42 });
const keyMat = new THREE.MeshStandardMaterial({ color: "#161a19", metalness: 0.2, roughness: 0.65 });
const deckMat = new THREE.MeshStandardMaterial({ color: "#0e1211", metalness: 0.3, roughness: 0.7 });
const glass = new THREE.MeshPhysicalMaterial({ color: "#030505", metalness: 0.1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 });
const screenOff = new THREE.MeshStandardMaterial({ color: "#07110e", emissive: "#0b2b26", emissiveIntensity: 0.35, roughness: 0.2 });
const titanium = new THREE.MeshStandardMaterial({ color: "#3a4a44", metalness: 0.9, roughness: 0.34 });
const lensMat = new THREE.MeshPhysicalMaterial({ color: "#050807", metalness: 0.4, roughness: 0.05, clearcoat: 1 });
const sage = new THREE.MeshStandardMaterial({ color: "#8eb69b", emissive: "#8eb69b", emissiveIntensity: 0.45, metalness: 0.3, roughness: 0.3 });

/** Marca "U com ponto" do Utopy em 3D (verso do notebook e do celular). */
function BrandMark({ size = 0.3 }: { size?: number }) {
  const geo = useMemo(() => {
    const curve = new THREE.CurvePath<THREE.Vector3>();
    const r = size * 0.35, top = size * 0.42, bottom = -size * 0.05;
    curve.add(new THREE.LineCurve3(new THREE.Vector3(-r, top, 0), new THREE.Vector3(-r, bottom, 0)));
    const arc = new THREE.EllipseCurve(0, bottom, r, r, Math.PI, 2 * Math.PI, false, 0);
    const pts = arc.getPoints(24).map((p) => new THREE.Vector3(p.x, p.y, 0));
    for (let i = 0; i < pts.length - 1; i++) curve.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    curve.add(new THREE.LineCurve3(new THREE.Vector3(r, bottom, 0), new THREE.Vector3(r, top, 0)));
    return new THREE.TubeGeometry(curve, 80, size * 0.055, 8, false);
  }, [size]);
  return (
    <group>
      <mesh geometry={geo} material={sage} />
      <mesh position={[0, -size * 0.6, 0]} material={sage}><sphereGeometry args={[size * 0.07, 16, 16]} /></mesh>
    </group>
  );
}

export function Laptop({ groupRef, lidRef }: { groupRef: RefObject<THREE.Group | null>; lidRef: RefObject<THREE.Group | null> }) {
  const keys = useRef<THREE.InstancedMesh>(null);
  const anchor = useRef<THREE.Object3D>(null);
  const cols = 13, rows = 5;

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    let n = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const wide = r === rows - 1 && c >= 4 && c <= 8;
      if (r === rows - 1 && c > 4 && c <= 8) continue; // barra de espaço ocupa várias teclas
      m.makeScale(wide ? 5.1 : 1, 1, 1);
      m.setPosition((c - (cols - 1) / 2) * 0.205 + (wide ? 0.41 : 0), 0.008, 0.42 + r * 0.19);
      keys.current?.setMatrixAt(n++, m);
    }
    if (keys.current) { keys.current.count = n; keys.current.instanceMatrix.needsUpdate = true; }
    screens.laptop.anchor = anchor.current;
    return () => { screens.laptop.anchor = null; };
  }, []);

  return (
    <group ref={groupRef}>
      {/* Origem visual no centro do conjunto; a dobradiça fica na origem do grupo interno. */}
      <group position={[0, -0.5, -0.6]}>
        <RoundedBox args={[3.2, 0.09, 2.2]} radius={0.04} smoothness={4} position={[0, -0.045, 1.1]} material={aluminum} castShadow receiveShadow />
        <mesh position={[0, 0.001, 0.78]} rotation={[-Math.PI / 2, 0, 0]} material={deckMat}><planeGeometry args={[2.86, 1.1]} /></mesh>
        <instancedMesh ref={keys} args={[undefined, undefined, rows * cols]} material={keyMat}>
          <boxGeometry args={[0.17, 0.014, 0.155]} />
        </instancedMesh>
        <mesh position={[0, 0.002, 1.74]} rotation={[-Math.PI / 2, 0, 0]} material={aluminumDark}><planeGeometry args={[1.15, 0.66]} /></mesh>

        <group ref={lidRef}>
          <RoundedBox args={[3.2, 2.06, 0.05]} radius={0.02} smoothness={4} position={[0, 1.03, -0.025]} material={aluminum} castShadow />
          <mesh position={[0, 1.03, 0.0015]} material={glass}><planeGeometry args={[3.14, 2.0]} /></mesh>
          <mesh position={[0, 1.0125, 0.0025]} material={screenOff}><planeGeometry args={[2.92, 1.825]} /></mesh>
          <object3D ref={anchor} position={[0, 1.0125, 0.004]} />
          <group position={[0, 1.05, -0.052]} rotation={[0, Math.PI, 0]}><BrandMark size={0.34} /></group>
        </group>
      </group>
    </group>
  );
}

export function Phone({ groupRef }: { groupRef: RefObject<THREE.Group | null> }) {
  const anchor = useRef<THREE.Object3D>(null);
  const body = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(roundedRect(0.8, 1.68, 0.13), {
      depth: 0.06, bevelEnabled: true, bevelThickness: 0.013, bevelSize: 0.012, bevelSegments: 5, curveSegments: 20,
    });
    g.translate(0, 0, -0.03);
    return g;
  }, []);
  const glassGeo = useMemo(() => new THREE.ShapeGeometry(roundedRect(0.79, 1.67, 0.125), 20), []);
  const screenGeo = useMemo(() => new THREE.ShapeGeometry(roundedRect(0.76, 1.645, 0.11), 20), []);

  useLayoutEffect(() => {
    screens.phone.anchor = anchor.current;
    return () => { screens.phone.anchor = null; };
  }, []);

  return (
    <group ref={groupRef}>
      <mesh geometry={body} material={titanium} castShadow />
      <mesh geometry={glassGeo} position={[0, 0, 0.0435]} material={glass} />
      <mesh geometry={screenGeo} position={[0, 0, 0.044]} material={screenOff} />
      <object3D ref={anchor} position={[0, 0, 0.045]} />
      {/* Botões laterais */}
      <mesh position={[0.413, 0.32, 0]} material={titanium}><boxGeometry args={[0.012, 0.2, 0.03]} /></mesh>
      <mesh position={[-0.413, 0.42, 0]} material={titanium}><boxGeometry args={[0.012, 0.1, 0.03]} /></mesh>
      <mesh position={[-0.413, 0.24, 0]} material={titanium}><boxGeometry args={[0.012, 0.16, 0.03]} /></mesh>
      {/* Verso: módulo de câmeras e marca */}
      <group position={[0, 0, -0.044]} rotation={[0, Math.PI, 0]}>
        <RoundedBox args={[0.32, 0.32, 0.025]} radius={0.01} smoothness={3} position={[0.19, 0.6, 0.012]} material={titanium} />
        {[[0.12, 0.67], [0.26, 0.67], [0.12, 0.53]].map(([x, y], i) => (
          <mesh key={i} position={[x, y, 0.027]} rotation={[Math.PI / 2, 0, 0]} material={lensMat}><cylinderGeometry args={[0.048, 0.048, 0.012, 24]} /></mesh>
        ))}
        <group position={[0, -0.05, 0.002]}><BrandMark size={0.2} /></group>
      </group>
    </group>
  );
}
