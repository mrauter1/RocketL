import RAPIER from '@dimforge/rapier3d-compat';
import { FIXED_TIMESTEP, GRAVITY } from '../config.js';

export async function createPhysicsSystem() {
  await RAPIER.init();

  const world = new RAPIER.World(GRAVITY);
  world.timestep = FIXED_TIMESTEP;

  return {
    RAPIER,
    world,
    step(deltaSeconds = FIXED_TIMESTEP) {
      world.timestep = deltaSeconds;
      world.step();
    },
    destroy() {
      world.free();
    },
  };
}
