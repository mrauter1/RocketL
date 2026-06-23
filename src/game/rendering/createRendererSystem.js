import * as THREE from 'three';

export function createRendererSystem(root) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07111f);
  scene.fog = new THREE.FogExp2(0x060a12, 0.018);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 300);
  camera.position.set(0, 5, -10);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  root.classList.add('game-shell');
  root.replaceChildren(renderer.domElement);

  return {
    scene,
    camera,
    renderer,
    resize() {
      const width = root.clientWidth || window.innerWidth;
      const height = root.clientHeight || window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    },
    render() {
      renderer.render(scene, camera);
    },
    destroy() {
      renderer.dispose();
    },
  };
}
