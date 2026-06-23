import * as THREE from 'three';

import { ARENA } from '../config.js';

export function createAtmosphere({ scene, palette }) {
  const atmosphere = new THREE.Group();
  const disposable = [];

  const hemiLight = new THREE.HemisphereLight(0x87b8ff, 0x04070f, 1.1);
  atmosphere.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
  keyLight.position.set(12, 18, 8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -40;
  keyLight.shadow.camera.right = 40;
  keyLight.shadow.camera.top = 40;
  keyLight.shadow.camera.bottom = -40;
  atmosphere.add(keyLight);

  const blueLight = new THREE.PointLight(palette.blueGoal, 18, 32, 2);
  blueLight.position.set(0, 2.5, -ARENA.length / 2 + 3);
  atmosphere.add(blueLight);

  const orangeLight = new THREE.PointLight(palette.orangeGoal, 18, 32, 2);
  orangeLight.position.set(0, 2.5, ARENA.length / 2 - 3);
  atmosphere.add(orangeLight);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(ARENA.width * 0.72, 0.18, 24, 120),
    new THREE.MeshBasicMaterial({
      color: palette.floorTrim,
      transparent: true,
      opacity: 0.42,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  atmosphere.add(ring);
  disposable.push(ring.geometry, ring.material);

  const dustGeometry = new THREE.BufferGeometry();
  const dustCount = 900;
  const dustPositions = new Float32Array(dustCount * 3);

  for (let index = 0; index < dustCount; index += 1) {
    const stride = index * 3;
    dustPositions[stride] = (Math.random() - 0.5) * ARENA.width * 2.3;
    dustPositions[stride + 1] = Math.random() * 16 + 1.2;
    dustPositions[stride + 2] = (Math.random() - 0.5) * ARENA.length * 2.3;
  }

  dustGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(dustPositions, 3),
  );

  const dustMaterial = new THREE.PointsMaterial({
    color: 0xbfd8ff,
    size: 0.08,
    transparent: true,
    opacity: 0.8,
    sizeAttenuation: true,
  });

  const dust = new THREE.Points(dustGeometry, dustMaterial);
  atmosphere.add(dust);
  disposable.push(dustGeometry, dustMaterial);

  scene.add(atmosphere);

  return {
    update(elapsedSeconds) {
      ring.rotation.z = elapsedSeconds * 0.18;
      dust.rotation.y = elapsedSeconds * 0.03;
      keyLight.position.x = Math.cos(elapsedSeconds * 0.35) * 16;
      keyLight.position.z = Math.sin(elapsedSeconds * 0.2) * 10;
    },
    destroy() {
      scene.remove(atmosphere);
      for (const asset of disposable) {
        asset.dispose();
      }
    },
  };
}
