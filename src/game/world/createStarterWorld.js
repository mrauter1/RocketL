import * as THREE from 'three';

import { createArena } from '../arena/createArena.js';
import { palette } from '../assets/palette.js';
import { createMatchBall } from '../ball/createMatchBall.js';
import { createPlayerCar } from '../car/createPlayerCar.js';
import { ARENA, KICKOFF_POSITIONS } from '../config.js';
import { createArcadeEffects } from '../effects/createArcadeEffects.js';
import { createAtmosphere } from '../effects/createAtmosphere.js';

export function createStarterWorld({ scene, physics }) {
  const atmosphere = createAtmosphere({ scene, palette });
  const stage = new THREE.Group();
  const arcadeEffects = createArcadeEffects({ parent: stage, palette });
  const arena = createArena({
    parent: stage,
    physics,
    palette,
  });
  const playerCar = createPlayerCar({
    parent: stage,
    physics,
    palette,
    spawn: KICKOFF_POSITIONS.car,
  });
  const ball = createMatchBall({
    parent: stage,
    physics,
    palette,
    spawn: KICKOFF_POSITIONS.ball,
  });

  scene.add(stage);
  const ballStallAnchor = new THREE.Vector3();
  let ballStallSeconds = 0;
  let stallTrackingActive = false;
  let transientMessage = '';
  let transientMessageSeconds = 0;

  function clearBallStallState() {
    ballStallSeconds = 0;
    stallTrackingActive = false;
  }

  function setTransientMessage(message, durationSeconds = 1.15) {
    transientMessage = message;
    transientMessageSeconds = durationSeconds;
  }

  function monitorBallStall(deltaSeconds, ballPosition, ballVelocity) {
    const nearGround = ballPosition.y <= ball.getRadius() + 0.45;
    const nearWall = Math.abs(ballPosition.x) >= ARENA.width / 2 - 2.1;
    const nearEndWall = Math.abs(ballPosition.z) >= ARENA.length / 2 - 2.2;
    const nearGoalPocket = Math.abs(ballPosition.z) >= ARENA.length / 2 - 5.5
      && Math.abs(ballPosition.x) >= ARENA.goalWidth / 2 - 0.4;
    const nearBoundary = nearWall || nearEndWall || nearGoalPocket;
    const lowMotion = ballVelocity.lengthSq() <= 1.1;

    if (!nearGround || !nearBoundary || !lowMotion) {
      clearBallStallState();
      return;
    }

    if (!stallTrackingActive) {
      ballStallAnchor.copy(ballPosition);
      stallTrackingActive = true;
      ballStallSeconds = 0;
      return;
    }

    if (ballStallAnchor.distanceToSquared(ballPosition) > 0.1) {
      ballStallAnchor.copy(ballPosition);
      ballStallSeconds = 0;
      return;
    }

    ballStallSeconds += deltaSeconds;

    if (ballStallSeconds < 2.4) {
      return;
    }

    rescueBall(ballPosition);
  }

  function rescueBall(ballPosition = ball.getPosition()) {
    const clearedPosition = {
      x: THREE.MathUtils.clamp(ballPosition.x * 0.76, -10.8, 10.8),
      y: ball.getRadius() + 0.7,
      z: THREE.MathUtils.clamp(ballPosition.z * 0.68, -14.5, 14.5),
    };
    ball.setState({
      position: clearedPosition,
      linearVelocity: {
        x: ballPosition.x === 0 ? 0 : -Math.sign(ballPosition.x) * 6.2,
        y: 7,
        z: ballPosition.z === 0 ? 0 : -Math.sign(ballPosition.z) * 7.4,
      },
      angularVelocity: { x: 0, y: 8, z: 0 },
    });
    arcadeEffects.triggerBoostPickup({
      x: clearedPosition.x,
      y: 0.55,
      z: clearedPosition.z,
    });
    setTransientMessage('Ball cleared');
    clearBallStallState();
  }

  const resetActors = () => {
    playerCar.reset();
    ball.reset();
    clearBallStallState();
  };

  resetActors();

  return {
    fixedUpdate({ deltaSeconds, input, match }) {
      if (!match.simulationActive) {
        return false;
      }

      playerCar.fixedUpdate({ deltaSeconds, input });
      return true;
    },
    afterPhysicsStep({ deltaSeconds, match }) {
      const ballPosition = ball.getPosition();
      const scoredGoal = arena.detectGoal(ballPosition, ball.getRadius());

      if (scoredGoal) {
        arcadeEffects.triggerGoalBurst(
          scoredGoal.scoringTeam,
          arena.getGoalCelebrationPosition(scoredGoal.scoringTeam),
        );
        clearBallStallState();
        return scoredGoal;
      }

      const boostPickups = arena.collectBoost(
        playerCar.getPosition(),
        playerCar.getBoostAmount() < 99.5,
      );

      for (const pickup of boostPickups) {
        const gained = playerCar.addBoost(pickup.amount);
        if (gained > 0.1) {
          arcadeEffects.triggerBoostPickup(pickup.position);
          setTransientMessage(`Boost +${Math.round(gained)}`);
        }
      }

      if (match.simulationActive) {
        monitorBallStall(deltaSeconds, ballPosition, ball.getVelocity());
      } else {
        clearBallStallState();
      }

      if (
        Math.abs(ballPosition.x) > ARENA.width
        || Math.abs(ballPosition.z) > ARENA.totalLength / 2 + 3
        || ballPosition.y < -4
      ) {
        ball.reset();
        clearBallStallState();
      }

      if (playerCar.isOutOfBounds(ARENA)) {
        playerCar.reset();
      }

      return null;
    },
    update({ elapsedSeconds, deltaSeconds }) {
      transientMessageSeconds = Math.max(0, transientMessageSeconds - deltaSeconds);
      if (transientMessageSeconds === 0) {
        transientMessage = '';
      }

      playerCar.update(elapsedSeconds);
      ball.update(elapsedSeconds);
      arena.update(elapsedSeconds, deltaSeconds);
      atmosphere.update(elapsedSeconds);
      arcadeEffects.update(deltaSeconds);
    },
    getCameraTarget() {
      return playerCar.getCameraTarget();
    },
    getHudInfo(match) {
      const carHud = playerCar.getHudInfo();
      const phaseLabel = match.matchPhase === 'kickoff'
        ? 'Kickoff reset'
        : match.matchPhase === 'finished'
          ? 'Match complete'
          : 'Solo practice live';

      return {
        sceneLabel: phaseLabel,
        ballHeight: ball.getPosition().y.toFixed(1),
        boostAmount: carHud.boostAmount,
        boostActive: carHud.boostActive,
        grounded: carHud.grounded,
        eventMessage: transientMessage,
      };
    },
    getDebugInfo() {
      return {
        car: playerCar.getDebugInfo(),
        ball: ball.getDebugInfo(),
        arena: arena.getDebugInfo(),
        effects: arcadeEffects.getDebugInfo(),
        transientMessage,
        ballStallSeconds: Number(ballStallSeconds.toFixed(3)),
      };
    },
    setBallState(nextState) {
      ball.setState(nextState);
    },
    setCarState(nextState) {
      playerCar.setState(nextState);
    },
    forceBallRescue() {
      rescueBall();
    },
    resetActors,
    resetCar() {
      playerCar.reset();
    },
    destroy() {
      scene.remove(stage);
      arena.destroy();
      atmosphere.destroy();
      arcadeEffects.destroy();
      playerCar.destroy();
      ball.destroy();
    },
  };
}
