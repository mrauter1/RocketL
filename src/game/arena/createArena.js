import * as THREE from 'three';

import { ARENA } from '../config.js';

const BOOST_PAD_PICKUP_AMOUNT = 35;
const BOOST_PAD_PICKUP_RADIUS = 1.45;
const BOOST_PAD_RESPAWN_SECONDS = 4;
const BOOST_PAD_LAYOUT = Object.freeze([
  { x: -10, z: -14 },
  { x: 0, z: -11 },
  { x: 10, z: -14 },
  { x: -12.5, z: 0 },
  { x: -4.2, z: 0 },
  { x: 4.2, z: 0 },
  { x: 12.5, z: 0 },
  { x: -10, z: 14 },
  { x: 0, z: 11 },
  { x: 10, z: 14 },
]);

function createBox(size, materialOptions) {
  return new THREE.Mesh(
    new THREE.BoxGeometry(size.x, size.y, size.z),
    new THREE.MeshStandardMaterial(materialOptions),
  );
}

function syncStaticBlock({
  disposable,
  parent,
  physics,
  size,
  position,
  color,
  opacity = 1,
  emissive = 0x000000,
  metalness = 0.18,
  roughness = 0.34,
}) {
  const mesh = createBox(size, {
    color,
    emissive,
    emissiveIntensity: emissive === 0x000000 ? 0 : 0.14,
    roughness,
    metalness,
    transparent: opacity < 1,
    opacity,
  });
  mesh.position.set(position.x, position.y, position.z);
  mesh.castShadow = opacity >= 0.95;
  mesh.receiveShadow = true;
  parent.add(mesh);
  disposable.push(mesh.geometry, mesh.material);

  const { RAPIER, world } = physics;
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(position.x, position.y, position.z),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2),
    body,
  );
}

function addDecorativeMesh(disposable, parent, geometry, material, position, rotation = null) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  if (rotation) {
    mesh.rotation.set(rotation.x, rotation.y, rotation.z);
  }
  parent.add(mesh);
  disposable.push(geometry, material);
  return mesh;
}

function createGoalCarpet(parent, disposable, color, z) {
  addDecorativeMesh(
    disposable,
    parent,
    new THREE.PlaneGeometry(ARENA.goalWidth - 0.4, ARENA.goalDepth - 0.2),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.17,
      side: THREE.DoubleSide,
    }),
    new THREE.Vector3(0, 0.04, z),
    new THREE.Vector3(-Math.PI / 2, 0, 0),
  );
}

function createBoostPad({ disposable, parent, palette, x, z, phase }) {
  const goalTint = z > 6
    ? palette.orangeGoal
    : z < -6
      ? palette.blueGoal
      : palette.boostPad;
  const pad = new THREE.Group();
  pad.position.set(x, 0.04, z);
  parent.add(pad);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 1.12, 0.16, 28),
    new THREE.MeshStandardMaterial({
      color: palette.stadiumDeck,
      emissive: palette.stadiumTrim,
      emissiveIntensity: 0.22,
      metalness: 0.5,
      roughness: 0.22,
    }),
  );
  base.receiveShadow = true;
  pad.add(base);
  disposable.push(base.geometry, base.material);

  const glowPlate = new THREE.Mesh(
    new THREE.CircleGeometry(1.16, 32),
    new THREE.MeshBasicMaterial({
      color: goalTint,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glowPlate.rotation.x = -Math.PI / 2;
  glowPlate.position.y = 0.05;
  pad.add(glowPlate);
  disposable.push(glowPlate.geometry, glowPlate.material);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.7, 0.1, 12, 38),
    new THREE.MeshBasicMaterial({
      color: goalTint,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.16;
  pad.add(ring);
  disposable.push(ring.geometry, ring.material);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.3, 0),
    new THREE.MeshBasicMaterial({
      color: palette.boostPadCore,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  );
  core.position.y = 0.34;
  pad.add(core);
  disposable.push(core.geometry, core.material);

  const light = new THREE.PointLight(goalTint, 2.1, 7, 2);
  light.position.y = 0.48;
  pad.add(light);

  return {
    core,
    glowPlate,
    light,
    phase,
    pickupPosition: new THREE.Vector3(x, 0.5, z),
    ring,
    cooldownSeconds: 0,
    amount: BOOST_PAD_PICKUP_AMOUNT,
  };
}

export function createArena({ parent, physics, palette }) {
  const disposable = [];
  const halfWidth = ARENA.width / 2;
  const halfFieldLength = ARENA.length / 2;
  const goalCenterOffset = halfFieldLength + ARENA.goalDepth / 2;
  const goalBackOffset = halfFieldLength + ARENA.goalDepth;
  const sideSpan = (ARENA.width - ARENA.goalWidth) / 2;
  const upperSpan = ARENA.wallHeight - ARENA.goalHeight;
  const arenaBody = new THREE.Group();
  const boostPads = [];

  parent.add(arenaBody);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(ARENA.width, 1, ARENA.totalLength),
    new THREE.MeshStandardMaterial({
      color: palette.floor,
      roughness: 0.85,
      metalness: 0.16,
    }),
  );
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  arenaBody.add(floor);
  disposable.push(floor.geometry, floor.material);

  const floorBody = physics.world.createRigidBody(
    physics.RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0),
  );
  physics.world.createCollider(
    physics.RAPIER.ColliderDesc.cuboid(ARENA.width / 2, 0.5, ARENA.totalLength / 2),
    floorBody,
  );

  const grid = new THREE.GridHelper(
    ARENA.length,
    18,
    palette.floorTrim,
    0x1a3c66,
  );
  grid.position.y = 0.02;
  const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const material of gridMaterials) {
    material.transparent = true;
    material.opacity = 0.42;
  }
  arenaBody.add(grid);
  disposable.push(grid.geometry, ...gridMaterials);

  addDecorativeMesh(
    disposable,
    arenaBody,
    new THREE.PlaneGeometry(0.42, ARENA.length),
    new THREE.MeshBasicMaterial({
      color: palette.floorTrim,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
    }),
    new THREE.Vector3(0, 0.03, 0),
    new THREE.Vector3(-Math.PI / 2, 0, 0),
  );

  const centerCircle = addDecorativeMesh(
    disposable,
    arenaBody,
    new THREE.TorusGeometry(4.8, 0.12, 16, 64),
    new THREE.MeshBasicMaterial({
      color: palette.floorTrim,
      transparent: true,
      opacity: 0.46,
    }),
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(Math.PI / 2, 0, 0),
  );

  const sideDecks = [
    { x: -halfWidth - 2.2, y: 1.05, z: 0, color: palette.stadiumDeck },
    { x: halfWidth + 2.2, y: 1.05, z: 0, color: palette.stadiumDeck },
  ];
  for (const deck of sideDecks) {
    const deckMesh = createBox(
      { x: 3.6, y: 2.1, z: ARENA.totalLength + 3 },
      {
        color: deck.color,
        emissive: palette.stadiumTrim,
        emissiveIntensity: 0.08,
        metalness: 0.16,
        roughness: 0.78,
      },
    );
    deckMesh.position.set(deck.x, deck.y, deck.z);
    deckMesh.receiveShadow = true;
    arenaBody.add(deckMesh);
    disposable.push(deckMesh.geometry, deckMesh.material);
  }

  const trimBars = [
    {
      size: { x: 0.18, y: 0.18, z: ARENA.totalLength + 0.6 },
      position: { x: halfWidth - 0.44, y: ARENA.wallHeight - 0.28, z: 0 },
      color: palette.blueGoal,
    },
    {
      size: { x: 0.18, y: 0.18, z: ARENA.totalLength + 0.6 },
      position: { x: -halfWidth + 0.44, y: ARENA.wallHeight - 0.28, z: 0 },
      color: palette.orangeGoal,
    },
  ];
  for (const strip of trimBars) {
    const stripMesh = createBox(strip.size, {
      color: strip.color,
      emissive: strip.color,
      emissiveIntensity: 0.5,
      metalness: 0.08,
      roughness: 0.2,
    });
    stripMesh.position.set(strip.position.x, strip.position.y, strip.position.z);
    arenaBody.add(stripMesh);
    disposable.push(stripMesh.geometry, stripMesh.material);
  }

  const bannerMaterial = (color) => new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
  });
  addDecorativeMesh(
    disposable,
    arenaBody,
    new THREE.PlaneGeometry(ARENA.goalWidth, 1.2),
    bannerMaterial(palette.orangeGoal),
    new THREE.Vector3(0, ARENA.goalHeight + 1.1, halfFieldLength - 0.18),
  );
  addDecorativeMesh(
    disposable,
    arenaBody,
    new THREE.PlaneGeometry(ARENA.goalWidth, 1.2),
    bannerMaterial(palette.blueGoal),
    new THREE.Vector3(0, ARENA.goalHeight + 1.1, -halfFieldLength + 0.18),
  );

  syncStaticBlock({
    disposable,
    parent: arenaBody,
    physics,
    size: { x: 1, y: ARENA.wallHeight, z: ARENA.totalLength },
    position: { x: halfWidth, y: ARENA.wallHeight / 2, z: 0 },
    color: palette.wallGlass,
    opacity: 0.32,
    roughness: 0.18,
  });
  syncStaticBlock({
    disposable,
    parent: arenaBody,
    physics,
    size: { x: 1, y: ARENA.wallHeight, z: ARENA.totalLength },
    position: { x: -halfWidth, y: ARENA.wallHeight / 2, z: 0 },
    color: palette.wallGlass,
    opacity: 0.32,
    roughness: 0.18,
  });

  const positiveGoalBlocks = [
    {
      size: { x: sideSpan, y: ARENA.wallHeight, z: ARENA.wallThickness },
      position: {
        x: -(ARENA.goalWidth + sideSpan) / 2,
        y: ARENA.wallHeight / 2,
        z: halfFieldLength,
      },
      color: palette.wall,
    },
    {
      size: { x: sideSpan, y: ARENA.wallHeight, z: ARENA.wallThickness },
      position: {
        x: (ARENA.goalWidth + sideSpan) / 2,
        y: ARENA.wallHeight / 2,
        z: halfFieldLength,
      },
      color: palette.wall,
    },
    {
      size: { x: ARENA.goalWidth, y: upperSpan, z: ARENA.wallThickness },
      position: {
        x: 0,
        y: ARENA.goalHeight + upperSpan / 2,
        z: halfFieldLength,
      },
      color: palette.orangeGoal,
      opacity: 0.55,
      emissive: palette.orangeGoal,
    },
    {
      size: {
        x: ARENA.goalWallThickness,
        y: ARENA.goalHeight,
        z: ARENA.goalDepth,
      },
      position: {
        x: -ARENA.goalWidth / 2,
        y: ARENA.goalHeight / 2,
        z: goalCenterOffset,
      },
      color: palette.orangeGoal,
      opacity: 0.22,
      emissive: palette.orangeGoal,
      roughness: 0.2,
    },
    {
      size: {
        x: ARENA.goalWallThickness,
        y: ARENA.goalHeight,
        z: ARENA.goalDepth,
      },
      position: {
        x: ARENA.goalWidth / 2,
        y: ARENA.goalHeight / 2,
        z: goalCenterOffset,
      },
      color: palette.orangeGoal,
      opacity: 0.22,
      emissive: palette.orangeGoal,
      roughness: 0.2,
    },
    {
      size: {
        x: ARENA.goalWidth + ARENA.goalWallThickness,
        y: ARENA.goalWallThickness,
        z: ARENA.goalDepth,
      },
      position: {
        x: 0,
        y: ARENA.goalHeight,
        z: goalCenterOffset,
      },
      color: palette.orangeGoal,
      opacity: 0.22,
      emissive: palette.orangeGoal,
      roughness: 0.2,
    },
    {
      size: {
        x: ARENA.goalWidth + ARENA.goalWallThickness,
        y: ARENA.goalHeight,
        z: ARENA.goalWallThickness,
      },
      position: {
        x: 0,
        y: ARENA.goalHeight / 2,
        z: goalBackOffset,
      },
      color: palette.orangeGoal,
      opacity: 0.18,
      emissive: palette.orangeGoal,
      roughness: 0.16,
    },
  ];

  const negativeGoalBlocks = positiveGoalBlocks.map((block) => ({
    ...block,
    position: {
      ...block.position,
      z: -block.position.z,
    },
    color: block.color === palette.orangeGoal ? palette.blueGoal : block.color,
    emissive: block.emissive === palette.orangeGoal ? palette.blueGoal : block.emissive,
  }));

  for (const block of [...positiveGoalBlocks, ...negativeGoalBlocks]) {
    syncStaticBlock({
      disposable,
      parent: arenaBody,
      physics,
      ...block,
    });
  }

  const ceiling = physics.world.createRigidBody(
    physics.RAPIER.RigidBodyDesc.fixed().setTranslation(0, ARENA.ceilingHeight, 0),
  );
  physics.world.createCollider(
    physics.RAPIER.ColliderDesc.cuboid(
      ARENA.width / 2,
      0.25,
      ARENA.totalLength / 2,
    ),
    ceiling,
  );

  createGoalCarpet(arenaBody, disposable, palette.orangeGoal, goalCenterOffset);
  createGoalCarpet(arenaBody, disposable, palette.blueGoal, -goalCenterOffset);

  BOOST_PAD_LAYOUT.forEach((position, index) => {
    boostPads.push(
      createBoostPad({
        disposable,
        parent: arenaBody,
        palette,
        x: position.x,
        z: position.z,
        phase: index * 0.67,
      }),
    );
  });

  return {
    collectBoost(playerPosition, canCollect = true) {
      if (!canCollect) {
        return [];
      }

      const pickups = [];

      for (const pad of boostPads) {
        if (pad.cooldownSeconds > 0) {
          continue;
        }

        if (
          Math.abs(playerPosition.x - pad.pickupPosition.x) <= BOOST_PAD_PICKUP_RADIUS
          && Math.abs(playerPosition.z - pad.pickupPosition.z) <= BOOST_PAD_PICKUP_RADIUS
          && Math.hypot(
            playerPosition.x - pad.pickupPosition.x,
            playerPosition.z - pad.pickupPosition.z,
          ) <= BOOST_PAD_PICKUP_RADIUS
          && Math.abs(playerPosition.y - pad.pickupPosition.y) <= 1.4
        ) {
          pad.cooldownSeconds = BOOST_PAD_RESPAWN_SECONDS;
          pickups.push({
            amount: pad.amount,
            position: {
              x: pad.pickupPosition.x,
              y: pad.pickupPosition.y,
              z: pad.pickupPosition.z,
            },
          });
        }
      }

      return pickups;
    },
    detectGoal(ballPosition, ballRadius) {
      const lateralLimit = ARENA.goalWidth / 2 - ballRadius;
      const maxCenterHeight = ARENA.goalHeight - ballRadius;
      const positiveGoalLine = halfFieldLength - ARENA.wallThickness / 2;
      const negativeGoalLine = -positiveGoalLine;

      if (
        Math.abs(ballPosition.x) <= lateralLimit
        && ballPosition.y <= maxCenterHeight
        && ballPosition.z - ballRadius > positiveGoalLine
      ) {
        return {
          defendingTeam: 'orange',
          scoringTeam: 'blue',
        };
      }

      if (
        Math.abs(ballPosition.x) <= lateralLimit
        && ballPosition.y <= maxCenterHeight
        && ballPosition.z + ballRadius < negativeGoalLine
      ) {
        return {
          defendingTeam: 'blue',
          scoringTeam: 'orange',
        };
      }

      return null;
    },
    getGoalCelebrationPosition(scoringTeam) {
      return {
        x: 0,
        y: 1.2,
        z: scoringTeam === 'blue'
          ? halfFieldLength + ARENA.goalDepth * 0.38
          : -(halfFieldLength + ARENA.goalDepth * 0.38),
      };
    },
    getDebugInfo() {
      return {
        boostPads: boostPads.map((pad) => ({
          position: {
            x: pad.pickupPosition.x,
            y: pad.pickupPosition.y,
            z: pad.pickupPosition.z,
          },
          cooldownSeconds: Number(pad.cooldownSeconds.toFixed(3)),
          available: pad.cooldownSeconds === 0,
          amount: pad.amount,
        })),
      };
    },
    update(elapsedSeconds, deltaSeconds) {
      centerCircle.rotation.z = elapsedSeconds * 0.12;

      for (const pad of boostPads) {
        pad.cooldownSeconds = Math.max(0, pad.cooldownSeconds - deltaSeconds);
        const readyRatio = 1 - pad.cooldownSeconds / BOOST_PAD_RESPAWN_SECONDS;
        const pulse = 0.72 + Math.sin(elapsedSeconds * 4.4 + pad.phase) * 0.18;
        const active = pad.cooldownSeconds === 0;

        pad.core.position.y = active
          ? 0.32 + pulse * 0.08
          : 0.18 + readyRatio * 0.12;
        pad.core.scale.setScalar(active ? 0.96 + pulse * 0.18 : 0.4 + readyRatio * 0.6);
        pad.ring.rotation.z = elapsedSeconds * 1.45 + pad.phase;
        pad.glowPlate.material.opacity = active
          ? 0.35 + pulse * 0.18
          : 0.08 + readyRatio * 0.16;
        pad.ring.material.opacity = active
          ? 0.82
          : 0.12 + readyRatio * 0.28;
        pad.light.intensity = active
          ? 2.2 + pulse * 1.2
          : 0.2 + readyRatio * 0.7;
      }
    },
    destroy() {
      parent.remove(arenaBody);
      for (const asset of disposable) {
        asset.dispose();
      }
    },
  };
}
