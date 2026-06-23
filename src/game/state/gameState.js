import {
  CAMERA_MODES,
  CAMERA_MODE_SEQUENCE,
  STORAGE_KEYS,
} from '../config.js';
import { createMatchController } from '../match/createMatchController.js';

function loadCameraMode() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEYS.CAMERA_MODE);
    return CAMERA_MODE_SEQUENCE.includes(value) ? value : CAMERA_MODES.CHASE;
  } catch {
    return CAMERA_MODES.CHASE;
  }
}

function persistCameraMode(cameraMode) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.CAMERA_MODE, cameraMode);
  } catch {
    // Storage is optional in private browsing and restricted contexts.
  }
}

export function createGameState() {
  const match = createMatchController();
  const state = {
    cameraMode: loadCameraMode(),
    paused: false,
    physicsReady: false,
  };

  return {
    getSnapshot() {
      return {
        ...state,
        ...match.getSnapshot(),
      };
    },
    markPhysicsReady() {
      state.physicsReady = true;
    },
    advance(deltaSeconds) {
      if (state.paused) {
        return;
      }

      match.tick(deltaSeconds);
    },
    togglePause() {
      state.paused = !state.paused;
    },
    cycleCameraMode() {
      const currentIndex = CAMERA_MODE_SEQUENCE.indexOf(state.cameraMode);
      const nextIndex = (currentIndex + 1) % CAMERA_MODE_SEQUENCE.length;
      state.cameraMode = CAMERA_MODE_SEQUENCE[nextIndex];
      persistCameraMode(state.cameraMode);
    },
    setCameraMode(cameraMode) {
      if (!CAMERA_MODE_SEQUENCE.includes(cameraMode)) {
        return;
      }

      state.cameraMode = cameraMode;
      persistCameraMode(cameraMode);
    },
    registerGoal(scoringTeam) {
      match.registerGoal(scoringTeam);
    },
    resetMatch() {
      match.reset();
    },
  };
}
