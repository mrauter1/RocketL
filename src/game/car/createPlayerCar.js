import * as THREE from 'three';

const DEFAULT_SPAWN_POSITION = Object.freeze({ x: 0, y: 0.92, z: 11 });
const DEFAULT_SPAWN_YAW = 0.2;
const CAR_HALF_EXTENTS = Object.freeze({ x: 0.95, y: 0.42, z: 1.6 });
const BOOST_MAX = 100;
const BOOST_DRAIN_PER_SECOND = 34;
const MAX_FORWARD_SPEED = 25;
const MAX_BOOST_SPEED = 34;
const MAX_REVERSE_SPEED = 11;
const GROUND_ACCELERATION = 40;
const BOOST_ACCELERATION = 52;
const REVERSE_ACCELERATION = 26;
const GROUND_DRAG = 20;
const LATERAL_GRIP = 22;
const STEER_RATE = 2.35;
const JUMP_SPEED = 11.5;
const JUMP_FORWARD_IMPULSE = 2.2;
const AIR_ACCELERATION = 8.5;
const AIR_BOOST_ACCELERATION = 18;
const AIR_PITCH_RATE = 3.1;
const AIR_YAW_RATE = 2.85;
const AIR_ROLL_RATE = 4.1;
const AIR_ANGULAR_RESPONSE = 18;
const UPRIGHT_RECOVERY = 8.5;
const BOOST_TRAIL_SCALE = 1.15;
const MAX_AIR_SPEED = 37;
const GROUND_RAY_LENGTH = 0.7;
const ROLLOVER_RECOVERY_SECONDS = 1.2;

const worldUp = new THREE.Vector3(0, 1, 0);
const localUpAxis = new THREE.Vector3(0, 1, 0);
const localForwardAxis = new THREE.Vector3(0, 0, 1);
const localRightAxis = new THREE.Vector3(1, 0, 0);
const translationVector = new THREE.Vector3();
const velocityVector = new THREE.Vector3();
const forwardVector = new THREE.Vector3();
const headingVector = new THREE.Vector3();
const rightVector = new THREE.Vector3();
const upVector = new THREE.Vector3();
const horizontalVelocity = new THREE.Vector3();
const horizontalVelocityTarget = new THREE.Vector3();
const focusPoint = new THREE.Vector3();
const lookAtPoint = new THREE.Vector3();
const targetQuaternion = new THREE.Quaternion();
const smoothedQuaternion = new THREE.Quaternion();
const workingQuaternion = new THREE.Quaternion();

function moveToward(current, target, maxDelta) {
  if (current < target) {
    return Math.min(current + maxDelta, target);
  }

  if (current > target) {
    return Math.max(current - maxDelta, target);
  }

  return current;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function syncRigidBody(mesh, rigidBody) {
  const translation = rigidBody.translation();
  const rotation = rigidBody.rotation();
  mesh.position.set(translation.x, translation.y, translation.z);
  mesh.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
}

function createThruster(material, coreMaterial, offsetX) {
  const thruster = new THREE.Group();

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.95, 12),
    material,
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.z = -0.4;
  thruster.add(flame);

  const core = new THREE.Mesh(
    new THREE.ConeGeometry(0.08, 0.7, 12),
    coreMaterial,
  );
  core.rotation.x = -Math.PI / 2;
  core.position.z = -0.28;
  thruster.add(core);

  thruster.position.set(offsetX, 0.02, -1.76);
  thruster.visible = false;

  return {
    thruster,
    disposable: [flame.geometry, core.geometry],
  };
}

function createCarMesh(palette) {
  const carMesh = new THREE.Group();
  const disposable = [];

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: palette.carBody,
    roughness: 0.34,
    metalness: 0.44,
  });
  const carBodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.65, 3.2),
    bodyMaterial,
  );
  carBodyMesh.castShadow = true;
  carBodyMesh.receiveShadow = true;
  carMesh.add(carBodyMesh);
  disposable.push(carBodyMesh.geometry, bodyMaterial);

  const roofMaterial = new THREE.MeshStandardMaterial({
    color: palette.carAccent,
    roughness: 0.18,
    metalness: 0.22,
  });
  const roofMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.35, 1.3),
    roofMaterial,
  );
  roofMesh.position.set(0, 0.46, -0.1);
  roofMesh.castShadow = true;
  carMesh.add(roofMesh);
  disposable.push(roofMesh.geometry, roofMaterial);

  const spoilerMaterial = new THREE.MeshStandardMaterial({
    color: palette.carTrim,
    roughness: 0.28,
    metalness: 0.34,
  });
  const spoiler = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.08, 0.28),
    spoilerMaterial,
  );
  spoiler.position.set(0, 0.42, -1.54);
  spoiler.castShadow = true;
  carMesh.add(spoiler);
  disposable.push(spoiler.geometry, spoilerMaterial);

  const wheelGeometry = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20);
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: palette.carWheel,
    roughness: 0.88,
    metalness: 0.08,
  });
  const wheelOffsets = [
    [-0.95, -0.18, 1.04],
    [0.95, -0.18, 1.04],
    [-0.95, -0.18, -1.04],
    [0.95, -0.18, -1.04],
  ];

  for (const offset of wheelOffsets) {
    const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(...offset);
    wheel.castShadow = true;
    carMesh.add(wheel);
  }

  disposable.push(wheelGeometry, wheelMaterial);

  const thrusterMaterial = new THREE.MeshBasicMaterial({
    color: palette.boostFlame,
    transparent: true,
    opacity: 0.95,
  });
  const thrusterCoreMaterial = new THREE.MeshBasicMaterial({
    color: palette.boostFlameCore,
    transparent: true,
    opacity: 0.9,
  });
  disposable.push(thrusterMaterial, thrusterCoreMaterial);

  const leftThruster = createThruster(thrusterMaterial, thrusterCoreMaterial, -0.44);
  const rightThruster = createThruster(thrusterMaterial, thrusterCoreMaterial, 0.44);
  carMesh.add(leftThruster.thruster, rightThruster.thruster);
  disposable.push(...leftThruster.disposable, ...rightThruster.disposable);

  return {
    mesh: carMesh,
    thrusters: [leftThruster.thruster, rightThruster.thruster],
    disposable,
  };
}

export function createPlayerCar({ parent, physics, palette, spawn }) {
  const { RAPIER, world } = physics;
  const { mesh, thrusters, disposable } = createCarMesh(palette);
  const spawnPosition = spawn?.position ?? DEFAULT_SPAWN_POSITION;
  const spawnYaw = spawn?.yaw ?? DEFAULT_SPAWN_YAW;
  const spawnQuaternion = new THREE.Quaternion().setFromAxisAngle(worldUp, spawnYaw);

  const rigidBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(
        spawnPosition.x,
        spawnPosition.y,
        spawnPosition.z,
      )
      .setRotation(spawnQuaternion)
      .setLinearDamping(0.22)
      .setAngularDamping(2.6)
      .setAdditionalSolverIterations(2)
      .setCanSleep(false)
      .setCcdEnabled(true),
  );

  world.createCollider(
    RAPIER.ColliderDesc.cuboid(
      CAR_HALF_EXTENTS.x,
      CAR_HALF_EXTENTS.y,
      CAR_HALF_EXTENTS.z,
    )
      .setDensity(1.4)
      .setFriction(1.3)
      .setRestitution(0.08),
    rigidBody,
  );

  parent.add(mesh);
  syncRigidBody(mesh, rigidBody);

  let boostAmount = BOOST_MAX;
  let boostActive = false;
  let grounded = false;
  let jumpAvailable = true;
  let lastHeading = new THREE.Vector3(0, 0, 1);
  let rolloverSeconds = 0;
  let recoveryCount = 0;

  function getBodyQuaternion() {
    const rotation = rigidBody.rotation();
    return workingQuaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
  }

  function getBodyPosition() {
    const translation = rigidBody.translation();
    return translationVector.set(translation.x, translation.y, translation.z);
  }

  function getBodyVelocity() {
    const velocity = rigidBody.linvel();
    return velocityVector.set(velocity.x, velocity.y, velocity.z);
  }

  function getHeading(quaternion) {
    forwardVector.copy(localForwardAxis).applyQuaternion(quaternion);
    headingVector.copy(forwardVector).setY(0);

    if (headingVector.lengthSq() > 0.0001) {
      headingVector.normalize();
      lastHeading.copy(headingVector);
    } else {
      headingVector.copy(lastHeading);
    }

    return headingVector;
  }

  function detectGrounded() {
    const position = rigidBody.translation();
    const ray = new RAPIER.Ray(
      { x: position.x, y: position.y + 0.05, z: position.z },
      { x: 0, y: -1, z: 0 },
    );
    const hit = world.castRayAndGetNormal(
      ray,
      GROUND_RAY_LENGTH,
      true,
      undefined,
      undefined,
      undefined,
      rigidBody,
    );

    return Boolean(hit && hit.normal.y > 0.55 && rigidBody.linvel().y <= 5.5);
  }

  function getUprightDot(quaternion = getBodyQuaternion()) {
    return upVector.copy(localUpAxis).applyQuaternion(quaternion).y;
  }

  function applyState({
    position = spawnPosition,
    rotation = spawnQuaternion,
    linearVelocity = { x: 0, y: 0, z: 0 },
    angularVelocity = { x: 0, y: 0, z: 0 },
    nextBoostAmount = BOOST_MAX,
  }) {
    rigidBody.setTranslation(position, true);
    rigidBody.setRotation(rotation, true);
    rigidBody.setLinvel(linearVelocity, true);
    rigidBody.setAngvel(angularVelocity, true);
    boostAmount = clamp(nextBoostAmount, 0, BOOST_MAX);
    boostActive = false;
    grounded = false;
    jumpAvailable = true;
    rolloverSeconds = 0;
    thrusters.forEach((thruster) => {
      thruster.visible = false;
      thruster.scale.setScalar(1);
    });
    syncRigidBody(mesh, rigidBody);
  }

  function reset() {
    applyState({});
    lastHeading.set(0, 0, 1);
  }

  function recoverUpright() {
    const position = rigidBody.translation();
    const quaternion = getBodyQuaternion();
    const heading = getHeading(quaternion);
    const safeYaw = Math.atan2(heading.x, heading.z);
    targetQuaternion.setFromAxisAngle(worldUp, safeYaw);
    rigidBody.setTranslation(
      {
        x: position.x,
        y: Math.max(position.y, spawnPosition.y) + 0.35,
        z: position.z,
      },
      true,
    );
    rigidBody.setRotation(targetQuaternion, true);
    rigidBody.setLinvel(
      {
        x: heading.x * 2.4,
        y: 3.2,
        z: heading.z * 2.4,
      },
      true,
    );
    rigidBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    jumpAvailable = true;
    boostActive = false;
    rolloverSeconds = 0;
    recoveryCount += 1;
  }

  function applyGroundDrive(deltaSeconds, throttle, steer, heading, wantsBoost) {
    const velocity = getBodyVelocity();
    const quaternion = getBodyQuaternion();
    const up = upVector.copy(worldUp).applyQuaternion(quaternion);

    targetQuaternion.setFromAxisAngle(worldUp, Math.atan2(heading.x, heading.z));
    smoothedQuaternion.copy(quaternion).slerp(
      targetQuaternion,
      clamp(deltaSeconds * UPRIGHT_RECOVERY, 0, 1),
    );
    rigidBody.setRotation(smoothedQuaternion, true);

    rightVector.copy(localRightAxis).applyQuaternion(targetQuaternion);
    horizontalVelocity
      .copy(velocity)
      .projectOnPlane(worldUp);

    const forwardSpeed = horizontalVelocity.dot(heading);
    const sideSpeed = horizontalVelocity.dot(rightVector);
    const targetSpeed = throttle > 0
      ? (wantsBoost ? MAX_BOOST_SPEED : MAX_FORWARD_SPEED)
      : throttle < 0
        ? -MAX_REVERSE_SPEED
        : 0;
    const acceleration = throttle > 0
      ? (wantsBoost ? BOOST_ACCELERATION : GROUND_ACCELERATION)
      : REVERSE_ACCELERATION;

    const nextForwardSpeed = throttle === 0
      ? moveToward(forwardSpeed, 0, GROUND_DRAG * deltaSeconds)
      : moveToward(forwardSpeed, targetSpeed, acceleration * deltaSeconds);
    const nextSideSpeed = moveToward(sideSpeed, 0, LATERAL_GRIP * deltaSeconds);

    horizontalVelocityTarget
      .copy(heading)
      .multiplyScalar(nextForwardSpeed)
      .addScaledVector(rightVector, nextSideSpeed);

    rigidBody.setLinvel(
      {
        x: horizontalVelocityTarget.x,
        y: Math.min(velocity.y, 0.25),
        z: horizontalVelocityTarget.z,
      },
      true,
    );

    const steeringSpeed = clamp(Math.abs(nextForwardSpeed) / MAX_FORWARD_SPEED, 0.18, 1);
    const steeringDirection = nextForwardSpeed >= -0.1 ? 1 : -1;
    const targetYawRate = steer * STEER_RATE * steeringSpeed * steeringDirection;
    const angularVelocity = rigidBody.angvel();

    rigidBody.setAngvel(
      {
        x: angularVelocity.x * 0.18 + up.x * 0.4,
        y: moveToward(angularVelocity.y, targetYawRate, 20 * deltaSeconds),
        z: angularVelocity.z * 0.18 + up.z * 0.4,
      },
      true,
    );
  }

  function applyAirControl(deltaSeconds, throttle, steer, heading, wantsBoost) {
    const velocity = getBodyVelocity();
    const boostAcceleration = wantsBoost ? AIR_BOOST_ACCELERATION : 0;

    horizontalVelocity
      .copy(velocity)
      .projectOnPlane(worldUp)
      .addScaledVector(heading, (AIR_ACCELERATION * throttle + boostAcceleration) * deltaSeconds);

    if (horizontalVelocity.length() > MAX_AIR_SPEED) {
      horizontalVelocity.setLength(MAX_AIR_SPEED);
    }

    rigidBody.setLinvel(
      {
        x: horizontalVelocity.x,
        y: velocity.y,
        z: horizontalVelocity.z,
      },
      true,
    );

    const angularVelocity = rigidBody.angvel();
    rigidBody.setAngvel(
      {
        x: moveToward(
          angularVelocity.x,
          -throttle * AIR_PITCH_RATE,
          AIR_ANGULAR_RESPONSE * deltaSeconds,
        ),
        y: moveToward(
          angularVelocity.y,
          steer * AIR_YAW_RATE,
          AIR_ANGULAR_RESPONSE * deltaSeconds,
        ),
        z: moveToward(
          angularVelocity.z,
          -steer * AIR_ROLL_RATE,
          AIR_ANGULAR_RESPONSE * deltaSeconds,
        ),
      },
      true,
    );
  }

  return {
    fixedUpdate({ deltaSeconds, input }) {
      const throttle = Number(input.isHeld('throttleForward')) - Number(input.isHeld('throttleReverse'));
      const steer = Number(input.isHeld('steerLeft')) - Number(input.isHeld('steerRight'));
      const quaternion = getBodyQuaternion();
      const heading = getHeading(quaternion);
      const position = getBodyPosition();
      const bodyVelocity = getBodyVelocity();

      grounded = detectGrounded();
      if (grounded) {
        jumpAvailable = true;
      }

      const uprightDot = getUprightDot(quaternion);
      const speed = bodyVelocity.length();
      const nearFloor = position.y <= spawnPosition.y + 0.38;
      const stuckUpsideDown = (grounded || nearFloor)
        && uprightDot < 0.2
        && speed < 6
        && Math.abs(bodyVelocity.y) < 2.5;
      rolloverSeconds = stuckUpsideDown
        ? rolloverSeconds + deltaSeconds
        : 0;

      if (rolloverSeconds >= ROLLOVER_RECOVERY_SECONDS) {
        recoverUpright();
        return;
      }

      const wantsBoost = input.isHeld('boost') && throttle > 0 && boostAmount > 0;
      boostActive = wantsBoost;

      if (boostActive) {
        boostAmount = Math.max(0, boostAmount - BOOST_DRAIN_PER_SECOND * deltaSeconds);
        boostActive = boostAmount > 0;
      }

      const wantsJump = input.consume('jump');
      if (wantsJump && grounded && jumpAvailable) {
        const velocity = rigidBody.linvel();
        rigidBody.setLinvel(
          {
            x: velocity.x,
            y: Math.max(velocity.y, JUMP_SPEED),
            z: velocity.z,
          },
          true,
        );
        rigidBody.applyImpulse(
          {
            x: heading.x * JUMP_FORWARD_IMPULSE,
            y: 0,
            z: heading.z * JUMP_FORWARD_IMPULSE,
          },
          true,
        );
        grounded = false;
        jumpAvailable = false;
      }

      if (grounded) {
        applyGroundDrive(deltaSeconds, throttle, steer, heading, boostActive);
      } else {
        applyAirControl(deltaSeconds, throttle, steer, heading, boostActive);
      }
    },
    update(elapsedSeconds) {
      syncRigidBody(mesh, rigidBody);

      const flamePulse = 0.8 + Math.sin(elapsedSeconds * 34) * 0.2;
      thrusters.forEach((thruster, index) => {
        thruster.visible = boostActive;
        if (boostActive) {
          const scale = BOOST_TRAIL_SCALE + flamePulse * 0.35 + index * 0.03;
          thruster.scale.set(1, 1, scale);
        }
      });
    },
    getCameraTarget() {
      const quaternion = getBodyQuaternion();
      const position = getBodyPosition();
      const velocity = getBodyVelocity();
      const heading = getHeading(quaternion);

      upVector.copy(worldUp).applyQuaternion(quaternion).normalize();
      forwardVector.copy(localForwardAxis).applyQuaternion(quaternion).normalize();
      rightVector.copy(localRightAxis).applyQuaternion(quaternion).normalize();
      focusPoint.copy(position).addScaledVector(worldUp, 0.9);
      lookAtPoint.copy(focusPoint).addScaledVector(heading, 2.8);

      return {
        position,
        velocity,
        quaternion,
        heading,
        forward: forwardVector,
        up: upVector,
        focusPoint,
        lookAt: lookAtPoint,
      };
    },
    getHudInfo() {
      return {
        boostAmount: boostAmount.toFixed(0),
        boostActive,
        grounded,
        uprightDot: getUprightDot(),
      };
    },
    addBoost(amount) {
      const nextBoostAmount = clamp(boostAmount + amount, 0, BOOST_MAX);
      const gained = nextBoostAmount - boostAmount;
      boostAmount = nextBoostAmount;
      return gained;
    },
    getBoostAmount() {
      return boostAmount;
    },
    getPosition() {
      const position = rigidBody.translation();
      return translationVector.set(position.x, position.y, position.z);
    },
    setState({
      position,
      rotation,
      linearVelocity,
      angularVelocity,
      boostAmount: nextBoostAmount,
    }) {
      applyState({
        position: position ?? spawnPosition,
        rotation: rotation ?? spawnQuaternion,
        linearVelocity,
        angularVelocity,
        nextBoostAmount: nextBoostAmount ?? BOOST_MAX,
      });
    },
    getDebugInfo() {
      const position = rigidBody.translation();
      const velocity = rigidBody.linvel();
      const angularVelocity = rigidBody.angvel();
      const rotation = rigidBody.rotation();

      return {
        boostAmount,
        boostActive,
        grounded,
        jumpAvailable,
        uprightDot: getUprightDot(),
        rolloverSeconds,
        recoveryCount,
        thrustersVisible: thrusters.every((thruster) => thruster.visible),
        position: { x: position.x, y: position.y, z: position.z },
        rotation: {
          x: rotation.x,
          y: rotation.y,
          z: rotation.z,
          w: rotation.w,
        },
        velocity: { x: velocity.x, y: velocity.y, z: velocity.z },
        angularVelocity: {
          x: angularVelocity.x,
          y: angularVelocity.y,
          z: angularVelocity.z,
        },
      };
    },
    isOutOfBounds(arena) {
      const position = rigidBody.translation();
      const maxLength = arena.totalLength ?? arena.length;
      return (
        position.y < -4
        || Math.abs(position.x) > arena.width * 0.75
        || Math.abs(position.z) > maxLength * 0.75
      );
    },
    reset,
    destroy() {
      parent.remove(mesh);
      for (const asset of disposable) {
        asset.dispose();
      }
    },
  };
}
