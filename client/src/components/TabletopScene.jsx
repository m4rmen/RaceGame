import React, { Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Matrix4, SRGBColorSpace, TextureLoader, Vector3 } from "three";

const start = -4.25;
const finish = 4.25;
const suits = ["clubs", "diamonds", "hearts", "spades"];
const colors = ["#b7e2a1", "#ffd07e", "#ffa49a", "#b6d7ff"];
const textureUrls = suits.map((suit) => `/Images/tabletop/${suit}.jpg`);
const lanePositions = suits.map((_, index) => (index - 1.5) * 1.16);
const moveMs = 700;

function Box({ position, size, color }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

function PlacedBoxes({ pieces, color }) {
  const boxes = useRef();
  useLayoutEffect(() => {
    const matrix = new Matrix4();
    pieces.forEach(({ position, size }, index) => {
      matrix.makeScale(...size).setPosition(...position);
      boxes.current.setMatrixAt(index, matrix);
    });
    boxes.current.instanceMatrix.needsUpdate = true;
    boxes.current.computeBoundingSphere();
  }, [pieces]);

  return (
    <instancedMesh ref={boxes} args={[undefined, undefined, pieces.length]}>
      <boxGeometry />
      <meshLambertMaterial color={color} />
    </instancedMesh>
  );
}

const rails = [
  { position: [0, 0.12, -2.48], size: [9.96, 0.18, 0.075] },
  { position: [0, 0.12, 2.48], size: [9.96, 0.18, 0.075] },
  ...[-2.48, 2.48].flatMap((edge) =>
    [-4.88, -2.44, 0, 2.44, 4.88].map((x) => ({
      position: [x, 0.105, edge],
      size: [0.09, 0.28, 0.12],
    })),
  ),
];

const laneDividers = [-1.16, 0, 1.16].map((z) => ({
  position: [0, 0.01, z],
  size: [9.35, 0.012, 0.022],
}));

const finishTiles = [0, 1].flatMap((column) =>
  Array.from({ length: 24 }, (_, row) => ({
    position: [finish + column * 0.19, 0.028, (row - 11.5) * 0.19],
    size: [0.19, 0.014, 0.19],
    light: (row + column) % 2 === 0,
  })),
);

const lightTiles = finishTiles.filter((tile) => tile.light);
const darkTiles = finishTiles.filter((tile) => !tile.light);

const TrackBase = React.memo(function TrackBase({ steps }) {
  const ticks = Array.from({ length: steps + 1 }, (_, index) => ({
    position: [start + ((finish - start) * index) / steps, 0.019, 0],
    size: [index ? 0.018 : 0.075, 0.013, 4.6],
  }));

  return (
    <>
      <Box position={[0, -0.26, 0]} size={[10.5, 0.48, 5.48]} color="#301c17" />
      <Box position={[0, -0.12, 0]} size={[10.44, 0.085, 5.42]} color="#b18b4c" />
      <Box position={[0, -0.063, 0]} size={[10.3, 0.126, 5.26]} color="#234136" />
      {lanePositions.map((z, index) => (
        <Box
          key={z}
          position={[0, 0.003, z]}
          size={[9.36, 0.008, 1.12]}
          color={index % 2 === 0 ? "#285342" : "#214838"}
        />
      ))}
      <PlacedBoxes pieces={rails} color="#b7985e" />
      <PlacedBoxes pieces={laneDividers} color="#86a079" />
      <PlacedBoxes key={steps} pieces={ticks} color="#64836d" />
      <PlacedBoxes pieces={lightTiles} color="#f5e0ac" />
      <PlacedBoxes pieces={darkTiles} color="#24332f" />
    </>
  );
});

function TabletopCamera({ portrait }) {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    const focus = new Vector3(0, 0.33, 0);
    camera.position.set(portrait ? -10.5 : -4, portrait ? 12.5 : 10, 11);
    camera.lookAt(focus);
    camera.updateMatrixWorld();

    const corner = new Vector3();
    let horizontal = 0;
    let vertical = 0;
    for (const x of [-5.25, 5.25]) {
      for (const y of [-0.5, 1.6]) {
        for (const z of [-2.74, 2.74]) {
          corner.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
          horizontal = Math.max(horizontal, Math.abs(corner.x));
          vertical = Math.max(vertical, Math.abs(corner.y));
        }
      }
    }
    camera.zoom =
      Math.min(size.width / (2 * horizontal), size.height / (2 * vertical)) * 0.94;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate, portrait]);
  return null;
}

function AceRunner({ progress, z, angle, texture, color, leading, setback, winning }) {
  const runner = useRef();
  const card = useRef();
  const dust = useRef();
  const movement = useRef(null);
  const invalidate = useThree((state) => state.invalidate);
  const target = start + (finish - start) * progress;
  const initialX = useRef(target);

  useLayoutEffect(() => {
    if (runner.current.position.x === target) {
      movement.current = null;
      card.current.position.y = 0;
      card.current.rotation.z = 0;
      dust.current.visible = false;
      invalidate();
      return;
    }
    movement.current = { from: runner.current.position.x, to: target, started: null };
    invalidate();
  }, [target, invalidate]);

  useFrame(() => {
    const move = movement.current;
    if (!move) return;
    const now = performance.now();
    move.started ??= now;
    const elapsed = Math.min((now - move.started) / moveMs, 1);
    const ease = 1 - (1 - elapsed) ** 3;
    const bounce = Math.sin(elapsed * Math.PI);
    const direction = Math.sign(move.to - move.from);

    runner.current.position.x = move.from + (move.to - move.from) * ease;
    card.current.rotation.z = -direction * bounce * 0.16;
    card.current.position.y = bounce * (direction > 0 ? 0.1 : 0.055);
    dust.current.visible = elapsed > 0 && elapsed < 1;
    dust.current.position.x = -direction * (0.33 + ease * 0.85);
    dust.current.scale.setScalar(Math.max(0.1, bounce));

    if (elapsed < 1) invalidate();
    else {
      runner.current.position.x = move.to;
      card.current.rotation.z = 0;
      card.current.position.y = 0;
      movement.current = null;
    }
  });

  return (
    <group ref={runner} position={[initialX.current, 0.03, z]}>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0.08, 0.025, 0.04]}
        scale={[1.08, 0.48, 1]}
      >
        <circleGeometry args={[0.64, 16]} />
        <meshBasicMaterial color="#192d26" />
      </mesh>
      <group ref={card}>
        <group rotation-y={angle}>
          <Box
            position={[0, 0.085, 0]}
            size={[0.81, 0.17, 0.49]}
            color={setback ? "#cf7860" : leading || winning ? "#f0c86d" : color}
          />
          <Box position={[0, 0.78, 0]} size={[0.77, 1.13, 0.07]} color="#ebcb8b" />
          <mesh position={[0, 0.78, 0.037]}>
            <planeGeometry args={[0.715, 1.075]} />
            <meshBasicMaterial map={texture} toneMapped={false} />
          </mesh>
        </group>
      </group>
      <group ref={dust} visible={false}>
        {[-0.11, 0.04, 0.17].map((offset, index) => (
          <mesh
            key={offset}
            rotation-x={-Math.PI / 2}
            position={[index * 0.19, 0.042, offset]}
            scale={[1, 0.58, 1]}
          >
            <circleGeometry args={[0.085, 8]} />
            <meshBasicMaterial color={color} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Scene({
  standings,
  totalSteps,
  leaders,
  finalFurlong,
  setbackSuit,
  winner,
  onReady,
  onUnavailable,
}) {
  const textures = useLoader(TextureLoader, textureUrls);
  const { gl, size, invalidate } = useThree();
  const portrait = size.width / size.height < 1.4;
  const angle = Math.atan2(portrait ? -10.5 : -4, 11);

  useLayoutEffect(() => {
    for (const texture of textures) {
      texture.colorSpace = SRGBColorSpace;
      texture.needsUpdate = true;
    }
    onReady();
    invalidate();
  }, [textures, onReady, invalidate]);

  useEffect(() => {
    const canvas = gl.domElement;
    const contextLost = (event) => {
      event.preventDefault();
      onUnavailable();
    };
    canvas.addEventListener("webglcontextlost", contextLost);
    return () => canvas.removeEventListener("webglcontextlost", contextLost);
  }, [gl, onUnavailable]);

  return (
    <>
      <color attach="background" args={["#102820"]} />
      <ambientLight intensity={1.8} />
      <directionalLight
        position={[2, 8, 4]}
        intensity={1.6}
        color={finalFurlong ? "#ffddab" : "#fff3df"}
      />
      <TabletopCamera portrait={portrait} />
      <TrackBase steps={totalSteps} />
      {suits.map((suit, index) => (
        <AceRunner
          key={suit}
          progress={standings[suit] / totalSteps}
          z={lanePositions[index]}
          angle={angle}
          texture={textures[index]}
          color={colors[index]}
          leading={leaders.includes(suit)}
          setback={suit === setbackSuit}
          winning={winner === `${suit}_ace`}
        />
      ))}
    </>
  );
}

export default function TabletopScene(props) {
  return (
    <Canvas
      orthographic
      frameloop="demand"
      dpr={1}
      camera={{ near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: "low-power" }}
      resize={{ scroll: false }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Suspense fallback={null}>
        <Scene {...props} />
      </Suspense>
    </Canvas>
  );
}
