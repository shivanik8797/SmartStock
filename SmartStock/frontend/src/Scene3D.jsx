import { Float, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import React from 'react';
export function Hero() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced)
        return <div className="hero-canvas" role="img" aria-label="SmartStock inventory illustration">
<div style={{ padding: 40, fontSize: 72, textAlign: "center", color: "var(--accent)" }}>▧</div>
</div>;
    return <div className="hero-canvas"><Canvas camera={{ position: [5, 4, 7], fov: 45 }}><ambientLight intensity={1.4}/><directionalLight position={[4, 8, 5]} intensity={2}/><Float speed={1.2} rotationIntensity={0.15}>{Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[(i % 3 - 1) * 1.15, Math.floor(i / 3) * .85 - 1, 0]}><boxGeometry args={[1, .72, .9]}/><meshStandardMaterial color={['#10B981', '#047857', '#26392F'][i % 3]} roughness={.5}/></mesh>)}</Float><OrbitControls enableZoom={false} autoRotate autoRotateSpeed={.7}/></Canvas>
    </div>;
}
