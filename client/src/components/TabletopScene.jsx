import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  Matrix4,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from "three";
import { CrampTray, DrawStation, projectCrampSlots } from "./TabletopCards";
import WagerStack from "./WagerStack";
import WorldCanvas from "./WorldCanvas";

const start = -4.25;
const finish = 4.25;
const suits = ["clubs", "diamonds", "hearts", "spades"];
const colors = ["#b7e2a1", "#ffd07e", "#ffa49a", "#b6d7ff"];
const textureUrls = suits.map((suit) => `/Images/tabletop/${suit}.jpg`);
const sceneTextures = [...textureUrls, "/Images/tabletop/deck.jpg"];
const lanePositions = suits.map((_, index) => (index - 1.5) * 1.16);
const wagerStackX = -6.93;
const cameraOffset = (portrait) => (portrait ? -6.8 : -4);
const moveMs = 700;
const beamStart = start - 0.25;
const beamLength = finish - start + 0.5;
const beamVertex = `
  varying vec2 laneUV;
  void main() {
    laneUV = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const beamFragment = `
  varying vec2 laneUV;
  uniform vec3 tint;
  uniform float origin;
  uniform float tip;
  uniform float strength;

  void main() {
    float side = abs(laneUV.y - 0.5);
    float bounds = 1.0 - smoothstep(0.39, 0.5, side);
    float width = (side - 0.34) * 36.0;
    float rails = exp(-width * width);
    float running = smoothstep(origin - 0.035, origin, laneUV.x)
      * (1.0 - smoothstep(tip, tip + 0.03, laneUV.x));
    float ahead = (laneUV.x - tip) * 59.0;
    float scanner = exp(-ahead * ahead) * bounds;
    float glow = (running * (0.20 * bounds + 0.74 * rails) + 0.88 * scanner) * strength;
    gl_FragColor = vec4(mix(tint, vec3(1.0), scanner * 0.42), clamp(glow, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`;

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
      <Box position={[-1.11, -0.26, 0]} size={[12.72, 0.48, 5.48]} color="#301c17" />
      <Box position={[-1.11, -0.12, 0]} size={[12.66, 0.085, 5.42]} color="#b18b4c" />
      <Box position={[-1.11, -0.063, 0]} size={[12.52, 0.126, 5.26]} color="#234136" />
      <Box
        position={[wagerStackX + 0.12, 0.008, 0]}
        size={[1.1, 0.018, 4.64]}
        color="#413a2b"
      />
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

function TabletopCamera({ portrait, crampCount, onLayout }) {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    const focus = new Vector3(-1.11, 0.42, 0.53);
    camera.position.set(focus.x + cameraOffset(portrait), portrait ? 22 : 10, 11.53);
    camera.lookAt(focus);
    camera.updateMatrixWorld();

    const corner = new Vector3();
    let horizontal = 0;
    let vertical = 0;
    for (const x of [-7.47, 5.25]) {
      for (const y of [-0.5, 1.78]) {
        for (const z of [-2.74, 3.91]) {
          corner.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
          horizontal = Math.max(horizontal, Math.abs(corner.x));
          vertical = Math.max(vertical, Math.abs(corner.y));
        }
      }
    }
    camera.zoom =
      Math.min(size.width / (2 * horizontal), size.height / (2 * vertical)) * 0.94;
    camera.updateProjectionMatrix();
    const laneMarkerX = size.width >= 660 ? -5.51 : -5.09;
    onLayout({
      lanes: lanePositions.map((z) => {
        corner.set(laneMarkerX, 0.075, z + 0.24).project(camera);
        return { left: `${(1 + corner.x) * 50}%`, top: `${(1 - corner.y) * 50}%` };
      }),
      cramps: projectCrampSlots(camera, crampCount),
    });
    invalidate();
  }, [camera, size.width, size.height, invalidate, portrait, crampCount, onLayout]);
  return null;
}

function AceRunner({
  progress,
  z,
  angle,
  pitch,
  texture,
  color,
  leading,
  setback,
  winning,
}) {
  const runner = useRef();
  const card = useRef();
  const dust = useRef();
  const beam = useRef();
  const beamUniforms = useMemo(
    () => ({
      tint: { value: new Color(color) },
      origin: { value: 0 },
      tip: { value: 0 },
      strength: { value: 0 },
    }),
    [color],
  );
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
      beam.current.visible = false;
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
    beam.current.visible = direction > 0 && elapsed < 1;
    if (beam.current.visible) {
      const uniforms = beam.current.material.uniforms;
      uniforms.origin.value = (move.from - beamStart) / beamLength;
      uniforms.tip.value = (runner.current.position.x + 0.19 - beamStart) / beamLength;
      uniforms.strength.value = Math.min(elapsed * 9, (1 - elapsed) * 3, 1);
    }

    if (elapsed < 1) invalidate();
    else {
      runner.current.position.x = move.to;
      card.current.rotation.z = 0;
      card.current.position.y = 0;
      movement.current = null;
    }
  });

  return (
    <>
      <mesh
        ref={beam}
        visible={false}
        position={[beamStart + beamLength / 2, 0.043, z]}
        rotation-x={-Math.PI / 2}
      >
        <planeGeometry args={[beamLength, 1.08]} />
        <shaderMaterial
          uniforms={beamUniforms}
          vertexShader={beamVertex}
          fragmentShader={beamFragment}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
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
            <group position={[0, 0.18, 0]} rotation-x={pitch}>
              <Box position={[0, 0.72, 0]} size={[0.91, 1.35, 0.07]} color="#ebcb8b" />
              <mesh position={[0, 0.72, 0.037]}>
                <planeGeometry args={[0.85, 1.285]} />
                <meshBasicMaterial map={texture} toneMapped={false} />
              </mesh>
            </group>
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
    </>
  );
}

function Scene({
  standings,
  coinCounts,
  totalSteps,
  leaders,
  finalFurlong,
  setbackSuit,
  winner,
  draws,
  crampCards,
  flyingIndex,
  onLayout,
  onReady,
}) {
  const textures = useLoader(TextureLoader, sceneTextures);
  const atlas = textures[suits.length];
  const { gl, size, invalidate } = useThree();
  const portrait = size.width / size.height < 1.4;
  const angle = Math.atan2(cameraOffset(portrait), 11);

  useLayoutEffect(() => {
    for (const texture of textures) {
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
      texture.needsUpdate = true;
    }
    onReady();
    invalidate();
  }, [textures, gl, onReady, invalidate]);

  return (
    <>
      <color attach="background" args={["#102820"]} />
      <ambientLight intensity={1.8} />
      <directionalLight
        position={[2, 8, 4]}
        intensity={1.6}
        color={finalFurlong ? "#ffddab" : "#fff3df"}
      />
      <TabletopCamera
        portrait={portrait}
        crampCount={crampCards.length}
        onLayout={onLayout}
      />
      <TrackBase steps={totalSteps} />
      <CrampTray cards={crampCards} flyingIndex={flyingIndex} atlas={atlas} />
      {suits.map((suit, index) => (
        <WagerStack
          key={suit}
          coins={coinCounts[suit] ?? 0}
          color={colors[index]}
          position={[wagerStackX, 0.02, lanePositions[index] - 0.08]}
        />
      ))}
      {suits.map((suit, index) => (
        <AceRunner
          key={suit}
          progress={standings[suit] / totalSteps}
          z={lanePositions[index]}
          angle={angle}
          pitch={portrait ? -0.33 : -0.1}
          texture={textures[index]}
          color={colors[index]}
          leading={leaders.includes(suit)}
          setback={suit === setbackSuit}
          winning={winner === `${suit}_ace`}
        />
      ))}
      <DrawStation cards={draws} atlas={atlas} portrait={portrait} />
    </>
  );
}

export default function TabletopScene({ onUnavailable, ...props }) {
  return (
    <WorldCanvas onUnavailable={onUnavailable}>
      <Scene {...props} />
    </WorldCanvas>
  );
}
