const KEY_BINDINGS = new Map([
  ['KeyW', 'throttleForward'],
  ['ArrowUp', 'throttleForward'],
  ['KeyS', 'throttleReverse'],
  ['ArrowDown', 'throttleReverse'],
  ['KeyA', 'steerLeft'],
  ['ArrowLeft', 'steerLeft'],
  ['KeyD', 'steerRight'],
  ['ArrowRight', 'steerRight'],
  ['Space', 'jump'],
  ['ShiftLeft', 'boost'],
  ['ShiftRight', 'boost'],
  ['KeyR', 'resetCar'],
  ['KeyC', 'toggleCamera'],
  ['KeyP', 'togglePause'],
  ['Escape', 'togglePause'],
]);

const PREVENT_DEFAULT = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

export function createInputController(target = window) {
  const heldActions = new Set();
  const queuedActions = new Set();

  const onKeyDown = (event) => {
    const action = KEY_BINDINGS.get(event.code);
    if (!action) {
      return;
    }

    if (PREVENT_DEFAULT.has(event.code)) {
      event.preventDefault();
    }

    if (!event.repeat) {
      queuedActions.add(action);
    }

    heldActions.add(action);
  };

  const onKeyUp = (event) => {
    const action = KEY_BINDINGS.get(event.code);
    if (!action) {
      return;
    }

    if (PREVENT_DEFAULT.has(event.code)) {
      event.preventDefault();
    }

    heldActions.delete(action);
  };

  const onBlur = () => {
    heldActions.clear();
    queuedActions.clear();
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);

  return {
    isHeld(action) {
      return heldActions.has(action);
    },
    consume(action) {
      const wasQueued = queuedActions.has(action);
      queuedActions.delete(action);
      return wasQueued;
    },
    getBindings() {
      return [
        'WASD / Arrows drive and steer',
        'Space jump',
        'Shift boost',
        'R reset car',
        'C toggle camera',
        'Esc or P pause',
      ];
    },
    destroy() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', onBlur);
    },
  };
}
