import * as THREE from 'three';

const gravity = new THREE.Vector3(0, -7.5, 0);

function randomSigned() {
  return Math.random() * 2 - 1;
}

export function createArcadeEffects({ parent, palette }) {
  const root = new THREE.Group();
  const particleGeometry = new THREE.IcosahedronGeometry(0.14, 0);
  const disposable = [particleGeometry];
  const particles = [];
  const flashRings = [];

  parent.add(root);

  function spawnBurst({
    position,
    color,
    count,
    speed,
    spread,
    upwardBias,
    lifeSeconds,
  }) {
    for (let index = 0; index < count; index += 1) {
      const mesh = new THREE.Mesh(
        particleGeometry,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.95,
        }),
      );
      mesh.position.copy(position);
      mesh.scale.setScalar(0.72 + Math.random() * 0.55);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      root.add(mesh);

      const velocity = new THREE.Vector3(
        randomSigned() * spread,
        upwardBias + Math.random() * speed,
        randomSigned() * spread,
      );
      if (velocity.lengthSq() > 0.01) {
        velocity.setLength(speed * (0.55 + Math.random() * 0.6));
      }

      particles.push({
        mesh,
        velocity,
        lifeSeconds,
        maxLifeSeconds: lifeSeconds,
      });
    }
  }

  function spawnFlashRing(position, color, lifeSeconds) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.82, 36),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(position);
    root.add(ring);
    flashRings.push({
      mesh: ring,
      lifeSeconds,
      maxLifeSeconds: lifeSeconds,
    });
  }

  return {
    triggerBoostPickup(position) {
      spawnBurst({
        position,
        color: palette.boostPad,
        count: 12,
        speed: 3.8,
        spread: 2.4,
        upwardBias: 2.8,
        lifeSeconds: 0.7,
      });
      spawnFlashRing(position, palette.boostPadCore, 0.45);
    },
    triggerGoalBurst(team, position) {
      const color = team === 'blue' ? palette.blueGoal : palette.orangeGoal;
      spawnBurst({
        position,
        color,
        count: 28,
        speed: 5.2,
        spread: 4.4,
        upwardBias: 3.5,
        lifeSeconds: 1.2,
      });
      spawnFlashRing(position, color, 0.75);
    },
    update(deltaSeconds) {
      for (let index = particles.length - 1; index >= 0; index -= 1) {
        const particle = particles[index];
        particle.lifeSeconds -= deltaSeconds;

        if (particle.lifeSeconds <= 0) {
          root.remove(particle.mesh);
          particle.mesh.material.dispose();
          particles.splice(index, 1);
          continue;
        }

        particle.velocity.addScaledVector(gravity, deltaSeconds * 0.65);
        particle.mesh.position.addScaledVector(particle.velocity, deltaSeconds);
        particle.mesh.rotation.x += deltaSeconds * 6;
        particle.mesh.rotation.y += deltaSeconds * 5;
        particle.mesh.material.opacity = particle.lifeSeconds / particle.maxLifeSeconds;
      }

      for (let index = flashRings.length - 1; index >= 0; index -= 1) {
        const flashRing = flashRings[index];
        flashRing.lifeSeconds -= deltaSeconds;

        if (flashRing.lifeSeconds <= 0) {
          root.remove(flashRing.mesh);
          flashRing.mesh.geometry.dispose();
          flashRing.mesh.material.dispose();
          flashRings.splice(index, 1);
          continue;
        }

        const age = 1 - flashRing.lifeSeconds / flashRing.maxLifeSeconds;
        flashRing.mesh.scale.setScalar(1 + age * 4.2);
        flashRing.mesh.material.opacity = 0.85 * (1 - age);
      }
    },
    getDebugInfo() {
      return {
        activeParticles: particles.length,
        activeRings: flashRings.length,
      };
    },
    destroy() {
      parent.remove(root);
      for (const particle of particles) {
        particle.mesh.material.dispose();
      }
      for (const flashRing of flashRings) {
        flashRing.mesh.geometry.dispose();
        flashRing.mesh.material.dispose();
      }
      for (const asset of disposable) {
        asset.dispose();
      }
    },
  };
}
