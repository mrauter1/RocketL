import './styles.css';
import { GameApp } from './game/GameApp.js';

const root = document.querySelector('#app');
const app = new GameApp(root);

window.__rocketlDebug = {
  getSnapshot() {
    return app.getDebugSnapshot();
  },
  setBallState(nextState) {
    app.setBallState(nextState);
  },
  setCarState(nextState) {
    app.setCarState(nextState);
  },
  forceBallRescue() {
    app.forceBallRescue();
  },
  resetActors() {
    app.resetActors();
  },
};

app.start().catch((error) => {
  console.error(error);
  app.destroy();
  root.innerHTML = `
    <div class="boot-error">
      <h1>Rocketl Failed To Boot</h1>
      <p>Check the browser console for the bootstrap error.</p>
    </div>
  `;
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    app.destroy();
  });
}
