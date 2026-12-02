import React, { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";

const back = "back_of_card";
const atlasSuits = ["clubs", "diamonds", "hearts", "spades"];
const atlasRanks = [
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "jack",
  "queen",
  "king",
];
// The deck atlas is laid out by suit and rank, followed by the back.
const atlasCards = [
  ...atlasSuits.flatMap((suit) => atlasRanks.map((rank) => `${suit}_${rank}`)),
  back,
];
const columns = 7;
const width = 0.78;
const height = width * (128 / 88);
const trayDepth = 3.26;
const traySurface = 0.045;
const crampX = (index, count) => (index + 0.5 - count / 2) * (9.65 / count);

export function projectCrampSlots(camera, count) {
  const point = new Vector3();
  return Array.from({ length: count }, (_, index) => {
    const x = crampX(index, count);
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const dx of [-width / 2, width / 2]) {
      for (const dz of [-height / 2, height / 2]) {
        point.set(x + dx, traySurface, trayDepth + dz).project(camera);
        const horizontal = ((1 + point.x) / 2) * 100;
        const vertical = ((1 - point.y) / 2) * 100;
        left = Math.min(left, horizontal);
        right = Math.max(right, horizontal);
        top = Math.min(top, vertical);
        bottom = Math.max(bottom, vertical);
      }
    }
    return {
      left: `${left}%`,
      top: `${top}%`,
      width: `${right - left}%`,
      height: `${bottom - top}%`,
    };
  });
}

function CardFace({ card, atlas, position, rotation }) {
  const geometry = useRef();
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const tile = atlasCards.includes(card)
      ? atlasCards.indexOf(card)
      : atlasCards.length - 1;
    const x = (tile % columns) * 96 + 4;
    const y = Math.floor(tile / columns) * 136 + 4;
    const u0 = (x + 0.5) / 672;
    const u1 = (x + 87.5) / 672;
    const v0 = 1 - (y + 127.5) / 952;
    const v1 = 1 - (y + 0.5) / 952;
    const uv = geometry.current.attributes.uv;
    uv.setXY(0, u0, v1);
    uv.setXY(1, u1, v1);
    uv.setXY(2, u0, v0);
    uv.setXY(3, u1, v0);
    uv.needsUpdate = true;
    invalidate();
  }, [card, invalidate]);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry ref={geometry} args={[width, height]} />
      <meshBasicMaterial map={atlas} toneMapped={false} />
    </mesh>
  );
}

export function CrampTray({ cards, flyingIndex, atlas }) {
  if (!cards.length) return null;
  return (
    <group>
      <mesh position={[0, -0.14, trayDepth]}>
        <boxGeometry args={[10.27, 0.342, 1.22]} />
        <meshLambertMaterial color="#3c2a1e" />
      </mesh>
      <mesh position={[0, 0.033, trayDepth]}>
        <boxGeometry args={[10.15, 0.01, 1.13]} />
        <meshLambertMaterial color="#63482f" />
      </mesh>
      {cards.map((card, index) => (
        <group key={index} visible={index !== flyingIndex}>
          <CardFace
            card={card}
            atlas={atlas}
            position={[crampX(index, cards.length), traySurface, trayDepth]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        </group>
      ))}
    </group>
  );
}

function DrawFlip({ card, atlas }) {
  const flip = useRef();
  const startedAt = useRef(null);
  const finished = useRef(false);
  const invalidate = useThree((state) => state.invalidate);
  useFrame(() => {
    if (finished.current) return;
    const now = performance.now();
    startedAt.current ??= now;
    const progress = Math.min((now - startedAt.current) / 440, 1);
    const eased = progress * progress * (3 - 2 * progress);
    flip.current.rotation.y = Math.PI * (1 - eased);
    flip.current.position.y = Math.sin(progress * Math.PI) * 0.075;
    if (progress < 1) invalidate();
    else finished.current = true;
  });
  return (
    <group ref={flip} rotation-y={Math.PI}>
      <CardFace card={card} atlas={atlas} position={[0, 0, 0.006]} />
      <CardFace
        card={back}
        atlas={atlas}
        position={[0, 0, -0.006]}
        rotation={[0, Math.PI, 0]}
      />
    </group>
  );
}

export function DrawStation({ cards, atlas, portrait }) {
  const station = useRef();
  const { camera, size, invalidate } = useThree();
  const [latest, ...recent] = cards;

  useLayoutEffect(() => {
    const cardHeight = Math.min(104, size.width * 0.21, size.height * 0.23);
    const cardWidth = cardHeight * (width / height);
    const fromRight = cardWidth / 2 + 13;
    const fromTop = cardHeight / 2 + 30;
    station.current.position
      .set(1 - (fromRight / size.width) * 2, 1 - (fromTop / size.height) * 2, -0.79)
      .unproject(camera);
    station.current.quaternion.copy(camera.quaternion);
    station.current.scale.setScalar(cardHeight / (camera.zoom * height));
    invalidate();
  }, [camera, size.width, size.height, invalidate, portrait]);

  return (
    <group ref={station}>
      <CardFace card={back} atlas={atlas} position={[latest ? 0.07 : 0, -0.05, -0.1]} />
      {recent.map((card, index) => (
        <CardFace
          key={card}
          card={card}
          atlas={atlas}
          position={[-0.24 * (index + 1), -0.04, -0.05 * (index + 1)]}
          rotation={[0, 0, 0.12 * (index + 1)]}
        />
      ))}
      {latest && <DrawFlip key={latest} card={latest} atlas={atlas} />}
    </group>
  );
}
