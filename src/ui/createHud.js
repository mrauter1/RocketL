function formatTimer(totalSeconds) {
  const displaySeconds = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(displaySeconds / 60);
  const seconds = displaySeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function toLabel(cameraMode) {
  return cameraMode.charAt(0).toUpperCase() + cameraMode.slice(1);
}

export function createHud(root, controlHints) {
  const overlay = document.createElement('div');
  overlay.className = 'hud';
  overlay.innerHTML = `
    <div class="hud-top">
      <div class="hud-panel hud-scoreboard">
        <p class="hud-title">Rocketl Arena</p>
        <p class="hud-score" data-score><span>Blue 0</span><span>Orange 0</span></p>
        <p class="hud-meta" data-timer>01:00 remaining</p>
      </div>
      <div class="hud-marquee" data-marquee hidden>
        <span class="hud-marquee-label" data-marquee-label>Opening kickoff</span>
        <strong class="hud-marquee-value" data-marquee-value>3</strong>
      </div>
      <div class="hud-panel hud-status" data-status>
        <strong>Booting physics...</strong>
      </div>
    </div>
    <div class="hud-center" data-overlay hidden>
      <div class="hud-center-primary" data-overlay-primary></div>
      <div class="hud-center-secondary" data-overlay-secondary></div>
    </div>
    <div class="hud-bottom">
      <div class="hud-panel hud-controls">
        <strong>Controls</strong><br />
        ${controlHints.join('<br />')}
      </div>
      <div class="hud-stack">
        <div class="hud-panel hud-boost" data-boost-panel>
          <div class="hud-boost-top">
            <strong>Boost</strong>
            <span data-boost-value>100</span>
          </div>
          <div class="hud-boost-bar">
            <span data-boost-fill></span>
          </div>
          <div class="hud-boost-meta" data-boost-state>Ready</div>
        </div>
        <div class="hud-panel hud-camera" data-camera>
          <strong>Camera:</strong> Chase
        </div>
      </div>
    </div>
  `;

  root.append(overlay);

  const score = overlay.querySelector('[data-score]');
  const timer = overlay.querySelector('[data-timer]');
  const status = overlay.querySelector('[data-status]');
  const camera = overlay.querySelector('[data-camera]');
  const marquee = overlay.querySelector('[data-marquee]');
  const marqueeLabel = overlay.querySelector('[data-marquee-label]');
  const marqueeValue = overlay.querySelector('[data-marquee-value]');
  const centerOverlay = overlay.querySelector('[data-overlay]');
  const overlayPrimary = overlay.querySelector('[data-overlay-primary]');
  const overlaySecondary = overlay.querySelector('[data-overlay-secondary]');
  const boostPanel = overlay.querySelector('[data-boost-panel]');
  const boostValue = overlay.querySelector('[data-boost-value]');
  const boostFill = overlay.querySelector('[data-boost-fill]');
  const boostState = overlay.querySelector('[data-boost-state]');

  return {
    update({ state, info }) {
      const boostPercent = Number(info.boostAmount ?? 0);
      score.innerHTML = `
        <span class="hud-team hud-team-blue">Blue ${state.scoreBlue}</span>
        <span class="hud-team hud-team-orange">Orange ${state.scoreOrange}</span>
      `;
      timer.textContent = `${formatTimer(state.remainingSeconds)} remaining`;
      const marqueeActive = Boolean(state.goalCelebrationText || state.countdownValue);
      marquee.hidden = !marqueeActive;
      marquee.classList.toggle('is-visible', marqueeActive);
      marqueeLabel.textContent = state.goalCelebrationText || state.overlaySecondary || 'Kickoff';
      marqueeValue.textContent = state.countdownValue ? String(state.countdownValue) : '';
      status.innerHTML = `
        <strong>${state.paused ? 'Paused' : info.sceneLabel}</strong><br />
        Rapier ${state.physicsReady ? 'online' : 'loading'} | Car ${info.grounded ? 'grounded' : 'airborne'} | Ball ${info.ballHeight}m
      `;
      camera.innerHTML = `<strong>Camera:</strong> ${toLabel(state.cameraMode)}`;
      const primary = state.paused ? 'PAUSED' : state.overlayPrimary;
      const secondary = state.paused
        ? 'Press Esc or P to resume'
        : state.overlaySecondary;
      const hasOverlay = Boolean(primary || secondary);
      centerOverlay.hidden = !hasOverlay;
      centerOverlay.classList.toggle('is-visible', hasOverlay);
      overlayPrimary.textContent = primary;
      overlaySecondary.textContent = secondary;
      boostValue.textContent = String(Math.round(boostPercent));
      boostFill.style.width = `${boostPercent}%`;
      const pickupMessage = info.eventMessage?.trim() ?? '';
      boostPanel.classList.toggle('is-active', Boolean(info.boostActive));
      boostPanel.classList.toggle('is-flash', Boolean(pickupMessage));
      boostState.textContent = pickupMessage || (
        info.boostActive
          ? 'Burning boost'
          : boostPercent > 0
            ? 'Ready'
            : 'Empty'
      );
    },
    destroy() {
      overlay.remove();
    },
  };
}
