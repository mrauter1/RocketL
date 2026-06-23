export const CAMERA_MODES = Object.freeze({
  CHASE: 'chase',
  ORBIT: 'orbit',
});

export const CAMERA_MODE_SEQUENCE = [
  CAMERA_MODES.CHASE,
  CAMERA_MODES.ORBIT,
];

export const STORAGE_KEYS = Object.freeze({
  CAMERA_MODE: 'rocketl.camera-mode',
});

export const FIXED_TIMESTEP = 1 / 60;

export const MATCH_DURATION_SECONDS = 60;
export const KICKOFF_COUNTDOWN_SECONDS = 3;
export const KICKOFF_GO_SECONDS = 0.75;

export const GRAVITY = { x: 0, y: -19.5, z: 0 };
export const BALL_RADIUS = 1.05;

export const ARENA = Object.freeze({
  width: 30,
  length: 42,
  totalLength: 52,
  wallHeight: 6.5,
  wallThickness: 0.8,
  ceilingHeight: 8.75,
  goalWidth: 9,
  goalHeight: 4.5,
  goalDepth: 5,
  goalWallThickness: 0.35,
});

export const KICKOFF_POSITIONS = Object.freeze({
  car: Object.freeze({
    position: Object.freeze({ x: 0, y: 0.92, z: -10.5 }),
    yaw: 0,
  }),
  ball: Object.freeze({
    position: Object.freeze({ x: 0, y: BALL_RADIUS + 0.1, z: 0 }),
  }),
});
