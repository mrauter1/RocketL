import * as THREE from 'three';

import { createCameraController } from './camera/createCameraController.js';
import { createInputController } from './controls/createInputController.js';
import { ARENA, FIXED_TIMESTEP } from './config.js';
import { createPhysicsSystem } from './physics/createPhysicsSystem.js';
import { createRendererSystem } from './rendering/createRendererSystem.js';
import { createGameState } from './state/gameState.js';
import { createStarterWorld } from './world/createStarterWorld.js';
import { createHud } from '../ui/createHud.js';

export class GameApp {
  constructor(root) {
    if (!root) {
      throw new Error('Missing #app mount point');
    }

    this.root = root;
    this.clock = new THREE.Clock();
    this.state = createGameState();
    this.input = createInputController(window);
    this.renderer = createRendererSystem(root);
    this.cameraController = createCameraController({
      camera: this.renderer.camera,
      arena: ARENA,
    });
    this.hud = createHud(root, this.input.getBindings());
    this.physics = null;
    this.world = null;
    this.destroyed = false;
    this.accumulator = 0;

    this.onResize = () => {
      this.renderer.resize();
    };

    this.frame = null;
  }

  async start() {
    this.physics = await createPhysicsSystem();
    this.world = createStarterWorld({
      scene: this.renderer.scene,
      physics: this.physics,
    });
    this.state.resetMatch();
    this.state.markPhysicsReady();

    this.renderer.resize();
    window.addEventListener('resize', this.onResize);
    this.clock.start();
    this.tick();
  }

  tick = () => {
    if (this.destroyed) {
      return;
    }

    const deltaSeconds = Math.min(this.clock.getDelta(), 0.1);
    const elapsedSeconds = this.clock.elapsedTime;

    if (this.input.consume('togglePause')) {
      this.state.togglePause();
    }

    if (this.input.consume('toggleCamera')) {
      this.state.cycleCameraMode();
    }

    if (this.input.consume('resetCar') && this.world) {
      this.world.resetCar();
    }

    this.accumulator += deltaSeconds;

    while (this.accumulator >= FIXED_TIMESTEP) {
      const fixedSnapshot = this.state.getSnapshot();
      if (!fixedSnapshot.paused) {
        this.state.advance(FIXED_TIMESTEP);
        const matchSnapshot = this.state.getSnapshot();
        const shouldStepPhysics = this.world.fixedUpdate({
          deltaSeconds: FIXED_TIMESTEP,
          input: this.input,
          match: matchSnapshot,
        });

        if (shouldStepPhysics) {
          this.physics.step(FIXED_TIMESTEP);
          const scoredGoal = this.world.afterPhysicsStep({
            deltaSeconds: FIXED_TIMESTEP,
            match: matchSnapshot,
          });

          if (scoredGoal) {
            this.state.registerGoal(scoredGoal.scoringTeam);
            this.world.resetActors();
          }
        }
      }
      this.accumulator -= FIXED_TIMESTEP;
    }

    const snapshot = this.state.getSnapshot();
    this.world.update({
      elapsedSeconds,
      deltaSeconds,
      match: snapshot,
    });
    this.cameraController.update({
      deltaSeconds,
      elapsedSeconds,
      cameraMode: snapshot.cameraMode,
      target: this.world.getCameraTarget(),
    });
    this.renderer.render();
    this.hud.update({
      state: snapshot,
      info: this.world.getHudInfo(snapshot),
    });

    this.frame = window.requestAnimationFrame(this.tick);
  };

  getDebugSnapshot() {
    return {
      state: this.state.getSnapshot(),
      world: this.world?.getDebugInfo() ?? null,
      camera: this.cameraController.getDebugInfo(),
    };
  }

  setBallState(nextState) {
    this.world?.setBallState(nextState);
  }

  setCarState(nextState) {
    this.world?.setCarState(nextState);
  }

  forceBallRescue() {
    this.world?.forceBallRescue();
  }

  resetActors() {
    this.world?.resetActors();
  }

  destroy() {
    this.destroyed = true;

    if (this.frame !== null) {
      window.cancelAnimationFrame(this.frame);
    }

    window.removeEventListener('resize', this.onResize);
    this.input.destroy();
    this.hud.destroy();
    this.world?.destroy();
    this.physics?.destroy();
    this.renderer.destroy();
  }
}
