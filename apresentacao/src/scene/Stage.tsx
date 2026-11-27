import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { Laptop, Phone } from "./Devices";
import { Driver } from "./Driver";

/** Estúdio digital: fundo transparente (o gradiente vem do CSS), luz de estúdio e partículas discretas. */
export function Stage({ lowPower, reduced }: { lowPower: boolean; reduced: boolean }) {
  const laptop = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const phone = useRef<THREE.Group>(null);

  return (
    <Canvas
      className="stage"
      dpr={lowPower ? [1, 1.25] : [1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: 32, near: 0.1, far: 80, position: [0, 0.5, 9.5] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.setClearColor(0x000000, 0);
      }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.25} />
      <directionalLight position={[4, 6, 5]} intensity={1.6} color="#f1f6ef" />
      <directionalLight position={[-6, 2, -4]} intensity={1.1} color="#8eb69b" />
      <pointLight position={[0, -2.5, 3]} intensity={6} distance={9} color="#235347" />
      <Environment resolution={lowPower ? 64 : 256} frames={1}>
        <Lightformer form="rect" intensity={2.2} color="#e9f3ec" position={[0, 5, -2]} scale={[12, 2, 1]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={1.4} color="#8eb69b" position={[-6, 1, 2]} scale={[3, 8, 1]} rotation={[0, Math.PI / 2, 0]} />
        <Lightformer form="rect" intensity={1.1} color="#daf1de" position={[6, 1.5, 1]} scale={[3, 7, 1]} rotation={[0, -Math.PI / 2, 0]} />
        <Lightformer form="ring" intensity={0.8} color="#a4c7ae" position={[0, 0, -8]} scale={6} />
      </Environment>

      <Laptop groupRef={laptop} lidRef={lid} />
      <Phone groupRef={phone} />

      {!lowPower && <ContactShadows position={[0, -1.6, 0]} opacity={0.35} scale={16} blur={2.6} far={4} color="#000" />}
      <Sparkles count={lowPower ? 40 : 110} scale={[14, 8, 8]} size={1.6} speed={reduced ? 0 : 0.18} opacity={0.45} color="#a4c7ae" />

      <Driver laptop={laptop} lid={lid} phone={phone} />
    </Canvas>
  );
}
