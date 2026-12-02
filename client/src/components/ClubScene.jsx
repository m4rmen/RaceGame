import React, { useLayoutEffect, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { SRGBColorSpace, TextureLoader } from "three";
import WorldCanvas from "./WorldCanvas";

const homeArt = ["/Images/tabletop/spades.jpg", "/Images/tabletop/hearts.jpg"];
const lobbyArt = ["/Images/tabletop/clubs.jpg", "/Images/tabletop/diamonds.jpg"];
const chipColors = ["#98c58d", "#d8a259", "#db8e74", "#99b4ce"];

function Arrive({ position, rotation = 0, delay = 0, children }) {
  const object = useRef();
  const started = useRef(null);
  const done = useRef(false);
  const invalidate = useThree((state) => state.invalidate);

  useFrame(() => {
    if (done.current) return;
    const now = performance.now();
    started.current ??= now;
    const elapsed = Math.min(Math.max((now - started.current - delay) / 480, 0), 1);
    const remaining = (1 - elapsed) ** 3;
    object.current.position.y = position[1] + 0.55 * remaining;
    object.current.rotation.z = rotation + remaining * 0.13;
    object.current.visible = now - started.current >= delay;
    if (elapsed < 1) invalidate();
    else done.current = true;
  });

  return (
    <group ref={object} position={position} rotation-z={rotation} visible={false}>
      {children}
    </group>
  );
}

function WoodBlock({ size, position, color }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

function Disc({ radius, depth, position, color }) {
  return (
    <mesh position={position}>
      <cylinderGeometry args={[radius, radius, depth, 32]} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

function Chip({ color, position, delay = 0 }) {
  return (
    <Arrive position={position} delay={delay}>
      <Disc radius={0.37} depth={0.11} position={[0, 0, 0]} color={color} />
      <Disc radius={0.28} depth={0.02} position={[0, 0.061, 0]} color="#d8be85" />
      <Disc radius={0.22} depth={0.024} position={[0, 0.068, 0]} color="#284c3a" />
    </Arrive>
  );
}

function AceDisplay({ texture, position, angle, tilt, delay }) {
  return (
    <Arrive position={position} rotation={tilt} delay={delay}>
      <group rotation={[-0.18, angle, 0]}>
        <WoodBlock size={[1.42, 2.03, 0.075]} position={[0, 1.01, 0]} color="#e4c995" />
        <mesh position={[0, 1.01, 0.041]}>
          <planeGeometry args={[1.35, 1.94]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      </group>
    </Arrive>
  );
}

function HomeStillLife({ textures }) {
  return (
    <>
      <Disc radius={2.75} depth={0.15} position={[0, -0.235, 0]} color="#39231b" />
      <Disc radius={2.7} depth={0.1} position={[0, -0.12, 0]} color="#b38b4a" />
      <Disc radius={2.64} depth={0.095} position={[0, -0.035, 0]} color="#234b3b" />
      <Disc radius={2.27} depth={0.012} position={[0, 0.019, 0]} color="#365847" />
      <Disc radius={2.25} depth={0.013} position={[0, 0.024, 0]} color="#2a5140" />
      <AceDisplay
        texture={textures[0]}
        position={[-0.7, 0.075, 0.16]}
        angle={-0.14}
        tilt={0.18}
        delay={0}
      />
      <AceDisplay
        texture={textures[1]}
        position={[0.65, 0.075, -0.15]}
        angle={-0.31}
        tilt={-0.19}
        delay={70}
      />
      <Chip color={chipColors[0]} position={[-1.2, 0.09, 1.71]} delay={150} />
      <Chip color={chipColors[2]} position={[0.22, 0.09, 1.65]} delay={200} />
      <Chip color={chipColors[3]} position={[1.46, 0.09, 1.07]} delay={240} />
      <Chip color={chipColors[1]} position={[1.52, 0.215, 1.03]} delay={280} />
    </>
  );
}

function LobbyStillLife({ textures, playerCount }) {
  const chips = Math.min(playerCount, 8);
  return (
    <>
      <WoodBlock size={[5.7, 0.28, 2.7]} position={[0, -0.18, 0]} color="#39271e" />
      <WoodBlock size={[5.63, 0.06, 2.63]} position={[0, -0.035, 0]} color="#b18c50" />
      <WoodBlock size={[5.53, 0.06, 2.52]} position={[0, 0.012, 0]} color="#234938" />
      <group position={[-1.55, 0.075, -0.02]} rotation-y={0.12}>
        <WoodBlock size={[1.06, 0.19, 1.48]} position={[0, 0.105, 0]} color="#c0a575" />
        {[0, 1].map((index) => (
          <mesh
            key={index}
            rotation-x={-Math.PI / 2}
            rotation-z={index * 0.22}
            position={[index * 0.29, 0.205 + index * 0.018, index * 0.17]}
          >
            <planeGeometry args={[1.03, 1.45]} />
            <meshBasicMaterial map={textures[index]} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {Array.from({ length: 8 }, (_, index) => {
        const position = [0.01 + (index % 4) * 0.69, 0.105, index < 4 ? -0.44 : 0.5];
        return index < chips ? (
          <Chip
            key={index}
            position={position}
            color={chipColors[index % chipColors.length]}
          />
        ) : (
          <Disc
            key={index}
            position={[position[0], 0.051, position[2]]}
            radius={0.24}
            depth={0.015}
            color="#365b48"
          />
        );
      })}
    </>
  );
}

function ClubArtwork({ variant, playerCount = 0, onReady }) {
  const lobby = variant === "lobby";
  const textures = useLoader(TextureLoader, lobby ? lobbyArt : homeArt);
  const { camera, size, invalidate } = useThree();

  useLayoutEffect(() => {
    for (const texture of textures) {
      texture.colorSpace = SRGBColorSpace;
      texture.needsUpdate = true;
    }
    onReady();
    invalidate();
  }, [textures, onReady, invalidate]);

  useLayoutEffect(() => {
    camera.position.set(lobby ? -2.4 : -3.4, lobby ? 6.5 : 4.9, 8.2);
    camera.lookAt(0, lobby ? 0 : 0.65, 0);
    camera.zoom = Math.min(size.width / 6.25, size.height / (lobby ? 3.2 : 5.15));
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate, lobby]);

  return (
    <>
      <ambientLight intensity={1.65} />
      <directionalLight color="#fff0d0" intensity={1.9} position={[-3, 6, 5]} />
      {lobby ? (
        <LobbyStillLife textures={textures} playerCount={playerCount} />
      ) : (
        <HomeStillLife textures={textures} />
      )}
    </>
  );
}

export default function ClubScene({ onUnavailable, ...art }) {
  return (
    <WorldCanvas onUnavailable={onUnavailable}>
      <ClubArtwork {...art} />
    </WorldCanvas>
  );
}
