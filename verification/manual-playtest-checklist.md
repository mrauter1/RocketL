# Manual Playtest Checklist

Use this checklist to capture the human evidence still required for the `implement-boost-pads-hud-and-presentation` subgoal.

## Setup

1. Start the dev server from the repo root:
   - `npm_config_cache=/tmp/.npm npm run dev -- --host 127.0.0.1 --clearScreen false`
2. Open `http://127.0.0.1:5173/` in a desktop browser.
3. Play for at least 5 continuous minutes using the normal controls:
   - `WASD` or arrow keys to drive and steer
   - `Space` to jump
   - `Shift` to boost
   - `C` to switch camera
   - `R` to reset the car if needed

## Record During Play

- Start time:
- End time:
- Browser used:
- Did boost pads visibly refill boost on contact?
- Did the HUD remain readable after checking `1280x720` and `1440x900`?
- Were goal celebration text and particles visible after scoring?

## Stability Notes

- Rollover incidents that left the car unrecovered for longer than 3 seconds:
  - Count:
  - Timestamps / notes:
- Ball stalls that lasted longer than 3 seconds:
  - Count:
  - Timestamps / notes:
- Camera losses that forced a page reload:
  - Count:
  - Timestamps / notes:

## Pass / Fail Summary

- Passes criterion 4?
- Notes:
