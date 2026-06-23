import {
  KICKOFF_COUNTDOWN_SECONDS,
  KICKOFF_GO_SECONDS,
  MATCH_DURATION_SECONDS,
} from '../config.js';

const MATCH_PHASES = Object.freeze({
  KICKOFF: 'kickoff',
  ACTIVE: 'active',
  FINISHED: 'finished',
});

function clampToZero(value) {
  return value <= 0.0001 ? 0 : value;
}

function formatGoalCelebration(kickoffReason) {
  return kickoffReason.replace(' scores!', ' SCORES!');
}

export function createMatchController() {
  const state = {
    phase: MATCH_PHASES.KICKOFF,
    remainingSeconds: MATCH_DURATION_SECONDS,
    scoreBlue: 0,
    scoreOrange: 0,
    kickoffSeconds: KICKOFF_COUNTDOWN_SECONDS,
    kickoffReason: 'Opening kickoff',
    goFlashSeconds: 0,
  };

  function startKickoff(kickoffReason) {
    state.phase = MATCH_PHASES.KICKOFF;
    state.kickoffSeconds = KICKOFF_COUNTDOWN_SECONDS;
    state.kickoffReason = kickoffReason;
    state.goFlashSeconds = 0;
  }

  function getOverlay() {
    if (state.phase === MATCH_PHASES.KICKOFF) {
      const countdownValue = Math.max(1, Math.ceil(state.kickoffSeconds));
      const goalCelebrationText = state.kickoffReason === 'Opening kickoff'
        ? ''
        : formatGoalCelebration(state.kickoffReason);

      return {
        primary: goalCelebrationText || String(countdownValue),
        secondary: goalCelebrationText
          ? `Kickoff in ${countdownValue}`
          : state.kickoffReason,
        countdownValue,
        goalCelebrationText,
      };
    }

    if (state.goFlashSeconds > 0) {
      return {
        primary: 'GO!',
        secondary: 'Ball is live',
        countdownValue: null,
        goalCelebrationText: '',
      };
    }

    if (state.phase === MATCH_PHASES.FINISHED) {
      return {
        primary: 'TIME!',
        secondary: `Final ${state.scoreBlue} - ${state.scoreOrange}`,
        countdownValue: null,
        goalCelebrationText: 'TIME!',
      };
    }

    return {
      primary: '',
      secondary: '',
      countdownValue: null,
      goalCelebrationText: '',
    };
  }

  return {
    tick(deltaSeconds) {
      if (state.phase === MATCH_PHASES.KICKOFF) {
        state.kickoffSeconds = clampToZero(state.kickoffSeconds - deltaSeconds);

        if (state.kickoffSeconds === 0) {
          state.phase = MATCH_PHASES.ACTIVE;
          state.goFlashSeconds = KICKOFF_GO_SECONDS;
        }

        return;
      }

      if (state.goFlashSeconds > 0) {
        state.goFlashSeconds = clampToZero(state.goFlashSeconds - deltaSeconds);
      }

      if (state.phase !== MATCH_PHASES.ACTIVE) {
        return;
      }

      state.remainingSeconds = clampToZero(state.remainingSeconds - deltaSeconds);

      if (state.remainingSeconds === 0) {
        state.phase = MATCH_PHASES.FINISHED;
        state.goFlashSeconds = 0;
      }
    },
    registerGoal(scoringTeam) {
      if (state.phase !== MATCH_PHASES.ACTIVE) {
        return;
      }

      if (scoringTeam === 'blue') {
        state.scoreBlue += 1;
      } else {
        state.scoreOrange += 1;
      }

      startKickoff(
        scoringTeam === 'blue'
          ? 'Blue scores!'
          : 'Orange scores!',
      );
    },
    getSnapshot() {
      const overlay = getOverlay();
      return {
        matchPhase: state.phase,
        simulationActive: state.phase === MATCH_PHASES.ACTIVE,
        scoreBlue: state.scoreBlue,
        scoreOrange: state.scoreOrange,
        remainingSeconds: state.remainingSeconds,
        overlayPrimary: overlay.primary,
        overlaySecondary: overlay.secondary,
        countdownValue: overlay.countdownValue,
        goalCelebrationText: overlay.goalCelebrationText,
      };
    },
    reset() {
      state.remainingSeconds = MATCH_DURATION_SECONDS;
      state.scoreBlue = 0;
      state.scoreOrange = 0;
      startKickoff('Opening kickoff');
    },
  };
}
