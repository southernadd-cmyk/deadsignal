import './ui/style.css';
import { App } from './ui/app';
import { setupScreen, titleScreen } from './ui/screens/system';

const root = document.getElementById('app')!;
const app = new App(root, titleScreen);
app.go(app.settings.firstLaunchDone ? titleScreen : setupScreen);

// Exposed for automated tests and debugging only; the game never reads it.
(window as unknown as { __deadsignal?: App }).__deadsignal = app;
