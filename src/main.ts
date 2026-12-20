import './ui/style.css';
import './ui/cockpit-redesign.css';
import './ui/no-scroll.css';
import './ui/aaa-shell.css';
import './ui/encounter-theatre.css';
import './ui/title-theatre.css';
import './ui/bridge-theatre.css';
import './ui/navigation-theatre.css';
import './ui/crew-theatre.css';
import './ui/engineering-theatre.css';
import './ui/journal-theatre.css';
import './ui/combat-theatre.css';
import './ui/dock-theatre.css';
import './ui/hub-display.css';
import './ui/wcag-reflow.css';
import './ui/side-story.css';
import { App } from './ui/app';
import { setupScreen, titleScreen } from './ui/screens/system';
import { registerGame } from './ui/screens/game';

const root = document.getElementById('app')!;
const app = new App(root, titleScreen);
registerGame(app);
app.go(app.settings.firstLaunchDone ? titleScreen : setupScreen);

// Exposed for automated tests and debugging only; the game never reads it.
(window as unknown as { __deadsignal?: App }).__deadsignal = app;

