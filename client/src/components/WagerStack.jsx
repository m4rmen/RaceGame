import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, DynamicDrawUsage, Matrix4 } from "three";

const maxCoins = 32;
const spacing = 0.083;

function positionCoins(stack, matrix, count, firstDropping, height) {
  stack.count = count;
  const stackHeight = Math.min(count, 10) * spacing + Math.max(count - 10, 0) * 0.013;
  const coinSpacing = count > 0 ? stackHeight / count : spacing;
  for (let index = 0; index < count; index++) {
    const lift = index >= firstDropping ? height : 0;
    matrix
      .makeScale(1, coinSpacing / spacing, 1)
      .setPosition(0, 0.041 + (index + 0.5) * coinSpacing + lift, 0);
    stack.setMatrixAt(index, matrix);
  }
  stack.instanceMatrix.needsUpdate = true;
}

export default function WagerStack({ coins, color, position }) {
  const stack = useRef();
  const count = Math.min(coins, maxCoins);
  const previous = useRef(count);
  const falling = useRef(null);
  const matrix = useMemo(() => new Matrix4(), []);
  const invalidate = useThree((state) => state.invalidate);

  useLayoutEffect(() => {
    const mesh = stack.current;
    const gold = new Color("#eec678");
    const brass = new Color("#bf8b4c");
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    for (let index = 0; index < maxCoins; index++) {
      mesh.setColorAt(index, index % 2 ? brass : gold);
    }
    mesh.instanceColor.needsUpdate = true;
  }, []);

  useLayoutEffect(() => {
    const first = previous.current;
    previous.current = count;
    falling.current = count > first ? { first, start: null } : null;
    positionCoins(stack.current, matrix, count, first, falling.current ? 0.54 : 0);
    invalidate();
  }, [count, invalidate, matrix]);

  useFrame(() => {
    const drop = falling.current;
    if (!drop) return;
    const now = performance.now();
    drop.start ??= now;
    const elapsed = Math.min((now - drop.start) / 300, 1);
    positionCoins(stack.current, matrix, count, drop.first, 0.54 * (1 - elapsed) ** 3);
    if (elapsed < 1) invalidate();
    else falling.current = null;
  });

  return (
    <group position={position}>
      <mesh position-y={0.02}>
        <cylinderGeometry args={[0.4, 0.42, 0.04, 20]} />
        <meshLambertMaterial color={color} />
      </mesh>
      <instancedMesh
        ref={stack}
        args={[undefined, undefined, maxCoins]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.35, 0.35, 0.076, 20]} />
        <meshLambertMaterial />
      </instancedMesh>
    </group>
  );
}
