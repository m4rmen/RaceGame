import React, { Suspense, useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";

function ContextWatcher({ onUnavailable }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    const lost = (event) => {
      event.preventDefault();
      onUnavailable();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [canvas, onUnavailable]);
  return null;
}

export default function WorldCanvas({ children, onUnavailable }) {
  return (
    <Canvas
      orthographic
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: "low-power" }}
      resize={{ scroll: false }}
      style={{ position: "absolute", inset: 0 }}
    >
      <ContextWatcher onUnavailable={onUnavailable} />
      <Suspense fallback={null}>{children}</Suspense>
    </Canvas>
  );
}
