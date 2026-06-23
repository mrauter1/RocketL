import * as THREE from 'three';

import { BALL_RADIUS } from '../config.js';

const translation = new THREE.Vector3();
const velocityVector = new THREE.Vector3();

function syncRigidBody(mesh, rigidBody) {
  const nextTranslation = rigidBody.translation();
  const rotation = rigidBody.rotation();
  mesh.position.set(nextTranslation.x, nextTranslation.y, nextTranslation.z);
  mesh.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
}

export function createMatchBall({ parent, physics, palette, spawn }) {
  const { RAPIER, world } = physics;
  const spawnPosition = spawn?.position ?? { x: 0, y: BALL_RADIUS + 0.1, z: 0 };

  function applyState({
    position = spawnPosition,
    rotation = { x: 0, y: 0, z: 0, w: 1 },
    linearVelocity = { x: 0, y: 0, z: 0 },
    angularVelocity = { x: 0, y: 0, z: 0 },
  }) {
    rigidBody.setTranslation(position, true);
    rigidBody.setRotation(rotation, true);
    rigidBody.setLinvel(linearVelocity, true);
    rigidBody.setAngvel(angularVelocity, true);
    syncRigidBody(ballGroup, rigidBody);
  }

  const ballGroup = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_RADIUS, 32, 32),
    new THREE.MeshStandardMaterial({
      color: palette.ball,
      roughness: 0.38,
      metalness: 0.12,
      emissive: palette.ballGlow,
      emissiveIntensity: 0.1,
    }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  ballGroup.add(mesh);

  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_RADIUS * 1.28, 18, 18),
    new THREE.MeshBasicMaterial({
      color: palette.ballGlow,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ballGroup.add(halo);

  const marker = new THREE.Mesh(
    new THREE.RingGeometry(BALL_RADIUS * 0.72, BALL_RADIUS * 1.32, 36),
    new THREE.MeshBasicMaterial({
      color: palette.ballGlow,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.position.y = 0.06;

  parent.add(ballGroup, marker);

  const rigidBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawnPosition.x, spawnPosition.y, spawnPosition.z)
      .setLinearDamping(0.1)
      .setAngularDamping(0.14)
      .setAdditionalSolverIterations(2)
      .setCanSleep(false)
      .setCcdEnabled(true),
  );

  world.createCollider(
    RAPIER.ColliderDesc.ball(BALL_RADIUS)
      .setDensity(1.1)
      .setRestitution(0.86)
      .setFriction(0.72),
    rigidBody,
  );

  syncRigidBody(ballGroup, rigidBody);

  return {
    update(elapsedSeconds = 0) {
      syncRigidBody(ballGroup, rigidBody);
      const velocity = rigidBody.linvel();
      const speed = Math.hypot(velocity.x, velocity.y, velocity.z);
      const heightFactor = THREE.MathUtils.clamp(ballGroup.position.y / 8, 0, 0.7);
      const haloPulse = 0.96 + Math.sin(elapsedSeconds * 4.5) * 0.06;

      halo.scale.setScalar(haloPulse + speed * 0.012);
      halo.material.opacity = 0.08 + Math.min(speed / 90, 0.15);
      mesh.material.emissiveIntensity = 0.1 + Math.min(speed / 70, 0.18);

      marker.position.set(ballGroup.position.x, 0.06, ballGroup.position.z);
      marker.scale.setScalar(1 + heightFactor);
      marker.material.opacity = 0.42 - heightFactor * 0.22;
    },
    reset() {
      applyState({});
    },
    setState(nextState) {
      applyState(nextState);
    },
    getPosition() {
      const current = rigidBody.translation();
      return translation.set(current.x, current.y, current.z);
    },
    getVelocity() {
      const velocity = rigidBody.linvel();
      return velocityVector.set(velocity.x, velocity.y, velocity.z);
    },
    getRadius() {
      return BALL_RADIUS;
    },
    getDebugInfo() {
      const position = rigidBody.translation();
      const velocity = rigidBody.linvel();
      return {
        radius: BALL_RADIUS,
        position: { x: position.x, y: position.y, z: position.z },
        velocity: { x: velocity.x, y: velocity.y, z: velocity.z },
      };
    },
    destroy() {
      parent.remove(ballGroup, marker);
      mesh.geometry.dispose();
      mesh.material.dispose();
      halo.geometry.dispose();
      halo.material.dispose();
      marker.geometry.dispose();
      marker.material.dispose();
    },
  };
}
