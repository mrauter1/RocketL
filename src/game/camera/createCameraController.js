import * as THREE from 'three';

import { CAMERA_MODES } from '../config.js';

const chaseBaseOffset = new THREE.Vector3(0, 3.8, -8.9);
const orbitBaseOffset = new THREE.Vector3(0, 10.5, 13.5);
const cameraUp = new THREE.Vector3(0, 1, 0);
const desiredPosition = new THREE.Vector3();
const desiredLookAt = new THREE.Vector3();
const smoothedLookAt = new THREE.Vector3();
const velocityLookAhead = new THREE.Vector3();
const clampMin = new THREE.Vector3();
const clampMax = new THREE.Vector3();
const orbitOffset = new THREE.Vector3();

function clampInArena(position, arena) {
  const cameraLength = arena.totalLength ?? arena.length;
  const cameraHeight = arena.ceilingHeight ?? arena.wallHeight;
  clampMin.set(
    -arena.width / 2 + 1,
    1.6,
    -cameraLength / 2 + 1,
  );
  clampMax.set(
    arena.width / 2 - 1,
    cameraHeight - 0.7,
    cameraLength / 2 - 1,
  );

  const x = THREE.MathUtils.clamp(position.x, clampMin.x, clampMax.x);
  const y = THREE.MathUtils.clamp(position.y, clampMin.y, clampMax.y);
  const z = THREE.MathUtils.clamp(position.z, clampMin.z, clampMax.z);
  const wasClamped = x !== position.x || y !== position.y || z !== position.z;

  position.set(x, y, z);

  return wasClamped;
}

export function createCameraController({ camera, arena }) {
  const debugState = {
    wasClamped: false,
    position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
    lookAt: { x: 0, y: 0, z: 0 },
  };

  smoothedLookAt.set(0, 1.5, 0);
  camera.up.set(0, 1, 0);

  return {
    update({ deltaSeconds, elapsedSeconds, cameraMode, target }) {
      if (!target) {
        return;
      }

      const speedFactor = THREE.MathUtils.clamp(
        target.velocity.length() / 24,
        0,
        1.35,
      );

      if (cameraMode === CAMERA_MODES.ORBIT) {
        const orbitAngle = elapsedSeconds * 0.22;
        orbitOffset
          .copy(orbitBaseOffset)
          .applyAxisAngle(THREE.Object3D.DEFAULT_UP, orbitAngle);
        desiredPosition.copy(target.position).add(orbitOffset);
        desiredLookAt.copy(target.focusPoint);
      } else {
        velocityLookAhead
          .copy(target.velocity)
          .setY(0)
          .multiplyScalar(0.18);

        if (velocityLookAhead.length() > 3.2) {
          velocityLookAhead.setLength(3.2);
        }

        desiredPosition
          .copy(target.position)
          .addScaledVector(target.heading, chaseBaseOffset.z)
          .addScaledVector(cameraUp, chaseBaseOffset.y + speedFactor * 0.45)
          .addScaledVector(target.velocity, 0.03);
        desiredLookAt
          .copy(target.lookAt)
          .addScaledVector(cameraUp, 0.4)
          .add(velocityLookAhead);
      }

      debugState.wasClamped = clampInArena(desiredPosition, arena);

      const positionDamping = 1 - Math.exp(-deltaSeconds * 6.5);
      const lookDamping = 1 - Math.exp(-deltaSeconds * 8);
      camera.position.lerp(desiredPosition, positionDamping);
      smoothedLookAt.lerp(desiredLookAt, lookDamping);
      camera.lookAt(smoothedLookAt);

      debugState.position = {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
      };
      debugState.lookAt = {
        x: smoothedLookAt.x,
        y: smoothedLookAt.y,
        z: smoothedLookAt.z,
      };
    },
    getDebugInfo() {
      return {
        ...debugState,
      };
    },
  };
}
