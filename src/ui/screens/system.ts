/** Non-game screens: first-launch setup, title, settings, input test, credits. */
import { graphicsQuality } from '../../access/graphics';
import { type MenuNode, action, group } from '../../access/menu';
import type { PressResult } from '../../access/input';
import {
  DEBOUNCE_MAX,
  DEBOUNCE_MIN,
  DEBOUNCE_STEP,
  DEFAULT_NEXT_KEYS,
  DEFAULT_ONE_KEYS,
  DEFAULT_SELECT_KEYS,
  SCAN_MAX,
  SCAN_MIN,
  SCAN_STEP,
  type Settings,
  describeKeys,
  keyName,
} from '../../storage/settings';
import type { App, ScreenFn, ScreenView } from '../app';
import { asset, esc } from '../html';
import { createTitleStage } from '../../presentation3d/index.mjs';
import { recordScreen } from './record';
import type { GameState } from '../../engine/types';
import { TITLE_HOOK } from '../../content/narrativeCrew';

/** Hooks the game layer registers so system screens can start/continue runs. */
export interface GameHooks {
  continueRun?: () => { enabled: boolean; reason?: string; label?: string; run: () => void };
  tutorialSummary?: () => string | null;
  expeditionSummary?: () => { status: string; location: string; event: string };
  newRun?: (app: App) => void;
  tutorial?: (app: App) => void;
  /** The saved expedition, read without opening it. */
  savedRun?: () => GameState | null;
  /** Called by Settings "Back" when settings were opened from inside a game. */
}
export const hooks: GameHooks = {};

const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

// ------------------------------------------------------------------ mode change

const REVERT_SECONDS = 30;

/**
 * Switch input mode. Moving to two-switch mode asks for confirmation *in the new mode*
 * and reverts after 30 s if nothing is selected, so a one-switch player can never be
 * stranded in a mode they cannot operate. This safety timer is the only timer in the
 * game and never affects game progress.
 */
export function setInputMode(app: App, mode: Settings['inputMode'], after?: () => void): void {
  const prev = app.settings.inputMode;
  if (prev === mode) {
    after?.();
    return;
  }
  app.updateSettings({ inputMode: mode });
  if (mode === 'one') {
    app.announce('One-switch mode on. Items are highlighted automatically; press your switch to choose.');
    after?.();
    return;
  }
  let left = REVERT_SECONDS;
  let decided = false;
  const body = () =>
    `<p>Two-switch mode is now on. The Next switch moves to the next item. The Select switch chooses.</p><p>Select <strong>Keep two-switch mode</strong> to keep it. If nothing is selected, the game returns to one-switch mode in <strong>${left}</strong> seconds.</p>`;
  const timer = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      clearInterval(timer);
      if (!decided && app.modalOpen === 'modecheck') {
        decided = true;
        app.closeModal(false);
        app.updateSettings({ inputMode: prev });
        app.announce('No selection made. Returned to one-switch mode.');
        app.render();
      }
    } else app.updateModalBody('modecheck', body());
  }, 1000);
  app.openModal({
    id: 'modecheck',
    title: 'Check two-switch mode',
    body: body(),
    focus: 'mode-keep',
    onClose: () => {
      clearInterval(timer);
      if (!decided) {
        decided = true;
        app.updateSettings({ inputMode: prev });
      }
    },
    menu: [
      action('mode-keep', 'Keep two-switch mode', () => {
        decided = true;
        clearInterval(timer);
        app.announce('Two-switch mode kept.');
        after?.();
      }),
      action('mode-revert', 'Return to one-switch mode', () => {
        decided = true;
        clearInterval(timer);
        app.updateSettings({ inputMode: prev });
        app.announce('Returned to one-switch mode.');
      }),
    ],
  });
}

// ------------------------------------------------------------------ first launch

export const setupScreen: ScreenFn = (app) => {
  const s = app.settings;
  const finish = () => {
    app.updateSettings({ firstLaunchDone: true });
    app.go(titleScreen);
  };
  return {
    id: 'setup',
    title: 'Welcome aboard',
    backdrop: 'title',
    body: `
      <p class="lede">DEAD SIGNAL is played by choosing one highlighted item at a time. No timing, no holding, no pointing.</p>
      <p>Right now items are highlighted automatically, one after another. When the one you want is highlighted, press your switch, or click/tap it.</p>
      <ul class="facts">
        <li><strong>One switch:</strong> the game highlights each choice in turn; press to choose.</li>
        <li><strong>Two switches:</strong> one switch moves to the next choice, the other chooses it.</li>
      </ul>
      <p>You can change this, the speed, and speech at any time in Settings.</p>`,
    intro: 'Welcome to Dead Signal. Choices highlight automatically. Press your switch to choose. Select one-switch or two-switch play. You can change speech and scanning speed here.',
    menu: [
      action('setup-one', 'Play with one switch', () => setInputMode(app, 'one', finish), {
        description: 'Automatic scanning. Wait for the highlight and press your switch to choose.',
      }),
      action('setup-two', 'Play with two switches', () => setInputMode(app, 'two', finish), {
        description: 'Next switch moves to the next item, Select switch chooses.',
      }),
      action('setup-speech', `Speech: ${s.speechEnabled ? 'on' : 'off'}`, () => {
        app.updateSettings({ speechEnabled: !s.speechEnabled });
        app.announce(app.speech.statusText());
      }, {
        enabled: app.speech.available,
        disabledReason: 'Speech is not available in this browser. All information is shown as text.',
        description: 'Reads the highlighted item aloud.',
      }),
      action('setup-slower', `Slower scanning (now ${secs(s.scanIntervalMs)})`, () => adjustScan(app, +SCAN_STEP), {
        enabled: s.scanIntervalMs < SCAN_MAX,
        disabledReason: 'Already at the slowest speed.',
      }),
      action('setup-faster', `Faster scanning (now ${secs(s.scanIntervalMs)})`, () => adjustScan(app, -SCAN_STEP), {
        enabled: s.scanIntervalMs > SCAN_MIN,
        disabledReason: 'Already at the fastest speed.',
      }),
    ],
  };
};

function adjustScan(app: App, delta: number): void {
  const v = app.settings.scanIntervalMs + delta;
  app.updateSettings({ scanIntervalMs: v, firstDwellMs: Math.max(app.settings.firstDwellMs, Math.min(v, SCAN_MAX)) });
  app.announce(`Scan speed ${secs(app.settings.scanIntervalMs)} per item.`);
}

// ------------------------------------------------------------------ title

let titleStage: ReturnType<typeof createTitleStage> | undefined;
export const titleScreen: ScreenFn = (app) => {
  const c = hooks.continueRun?.();
  const summary = hooks.expeditionSummary?.();
  const tutorial = hooks.tutorialSummary?.();
  const cinematic = app.settings.graphicsEnabled && window.innerWidth >= 1101 && window.innerHeight >= 561;
  if (cinematic) titleStage ??= createTitleStage({seed:2187});
  const notYet = 'Not available in this build yet.';
  return {
    id: 'title',
    title: 'DEAD SIGNAL',
    backdrop: 'title',
    ...(cinematic && titleStage ? {presentation3d:{scene:titleStage,heading:'WAYFARER',subtitle:'Extrasolar Activities Division · Dead relay'}} : {}),
    ...(app.keyboardNavigation ? {intro:"Keyboard navigation active. Tab and Shift+Tab move focus; Enter or Space selects."} : {}),
    focus: c?.enabled ? 'title-continue' : 'title-new',
    body: `
      <div class="title-art" aria-hidden="true"><img class="title-logo" src="${asset('branding/logo.png')}" alt="" onerror="this.remove()"><div class="title-identity">SCP FOUNDATION · AD ASTRA PER ASPERA</div></div>
      <p class="tagline">The universe went quiet. Your ship didn't.</p>
      ${app.speech.offlineMode() ? `<p class="offline-speech-note">${esc(app.speech.offlineNotice())}</p>` : ''}
      <p>${esc(TITLE_HOOK)}</p>
      <p>2187. The interstellar relay network has collapsed. Captain the salvage ship <strong>Wayfarer</strong>, follow an impossible transmission, and decide what to do with its source.</p>
      ${summary ? `<section class="expedition-summary" aria-label="Expedition status"><h2>Expedition status</h2><p>${esc(summary.status)}</p><p>${esc(summary.location)}</p><h2>Current event</h2><p>${esc(summary.event)}</p>${tutorial ? `<p><strong>Saved tutorial:</strong> ${esc(tutorial)}. Separate from expedition.</p>` : ''}</section>` : ''}`,
    menu: [
      action('title-continue', c?.label ?? 'Continue', () => c?.run(), {
        enabled: !!c?.enabled,
        disabledReason: c?.reason ?? 'No saved expedition.',
      }),
      action('title-new', 'New expedition', () => hooks.newRun?.(app), {
        enabled: !!hooks.newRun,
        disabledReason: notYet,
        description: 'Begin a new voyage.',
      }),
      action('title-tutorial', tutorial ? 'Resume tutorial' : 'Tutorial', () => hooks.tutorial?.(app), {
        enabled: !!hooks.tutorial,
        disabledReason: notYet,
        description: tutorial ? `Saved tutorial: ${tutorial}. Resume or restart it separately from your expedition.` : 'Recommended for new players. Practise controls and learn to command the Wayfarer without replacing your expedition.',
      }),
      action('title-settings', 'Accessibility and settings', () => app.go(settingsScreen(titleScreen))),
      action('title-record', 'Endings, clues and credits', () => app.go(recordScreen)),
      ...(app.hubIntegrated ? [action('title-exit-hub','Exit game',()=>window.parent.postMessage({action:'focusBackButton'},'*'),{confirm:{title:'Return to the Hub?',body:'Your saved expedition is kept.',confirmLabel:'Exit game'}})] : []),
    ],
  };
};

// ------------------------------------------------------------------ settings

export function settingsScreen(back: ScreenFn, backLabel = 'Back'): ScreenFn {
  const screen: ScreenFn = (app) => {
    const s = app.settings;
    const quality=graphicsQuality();
    const set = (patch: Partial<Settings>, msg: string) => {
      app.updateSettings(patch);
      app.announce(msg);
    };
    const toggle = (k: keyof Settings, label: string, extra: Partial<Parameters<typeof action>[3]> = {}) =>
      action(`set-${k}`, `${label}: ${s[k] ? 'on' : 'off'}`, () => set({ [k]: !s[k] } as Partial<Settings>, `${label} ${!s[k] ? 'on' : 'off'}.`), extra);
    const stepper = (
      key: 'scanIntervalMs' | 'firstDwellMs' | 'debounceMs',
      name: string,
      lo: number,
      hi: number,
      step: number,
      fmt: (v: number) => string,
      upWord: string,
      downWord: string,
    ): MenuNode[] => [
      action(`set-${key}-up`, `${upWord} (${name} ${fmt(s[key])})`, () => set({ [key]: s[key] + step }, `${name} ${fmt(Math.min(hi, s[key] + step))}.`), {
        enabled: s[key] < hi,
        disabledReason: `Already at the maximum (${fmt(hi)}).`,
      }),
      action(`set-${key}-down`, `${downWord} (${name} ${fmt(s[key])})`, () => set({ [key]: s[key] - step }, `${name} ${fmt(Math.max(lo, s[key] - step))}.`), {
        enabled: s[key] > lo,
        disabledReason: `Already at the minimum (${fmt(lo)}).`,
      }),
    ];
    const capture = (which: 'one' | 'next' | 'select') => () => {
      const name = which === 'one' ? 'select (one-switch)' : which;
      app.scanner.hold('capture');
      app.openModal({
        id: 'capture',
        title: `Add a key for ${name}`,
        body: `<p>Press the key or switch you want to add now. Existing keys keep working, so you cannot lock yourself out. A key already used for the other switch is refused.</p>`,
        menu: [],
        onClose: () => {
          app.input.setCapture(null);
          app.scanner.release('capture');
        },
      });
      app.input.setCapture((code) => {
        app.closeModal(false);
        const cur = app.settings;
        let msg: string;
        if (which === 'one') {
          app.updateSettings({ oneSwitchKeys: [...cur.oneSwitchKeys, code] });
          msg = `${keyName(code)} added as a one-switch key.`;
        } else {
          const own = which === 'next' ? cur.nextKeys : cur.selectKeys;
          const other = which === 'next' ? cur.selectKeys : cur.nextKeys;
          if (other.includes(code)) msg = `${keyName(code)} is already used for ${which === 'next' ? 'Select' : 'Next'}. Nothing changed.`;
          else {
            app.updateSettings(which === 'next' ? { nextKeys: [...own, code] } : { selectKeys: [...own, code] });
            msg = `${keyName(code)} added for ${which === 'next' ? 'Next' : 'Select'}.`;
          }
        }
        app.announce(msg);
        app.render();
      });
    };
    const view: ScreenView = {
      id: 'settings',
      title: 'Accessibility and settings',
      backdrop: 'plain',
      body: `
        <section class="settings-brief" aria-label="Current accessibility settings"><h2>Current setup</h2><p>${s.inputMode === "one" ? "One switch" : "Two switches"} · ${s.textSize}px text · ${s.highContrast ? "High contrast" : "Standard contrast"}</p><p class="settings-key-summary">${app.keyboardNavigation ? "Keyboard navigation active. Tab and Shift+Tab move focus; Enter or Space selects. Saved switch preferences are unchanged." : s.inputMode === 'one' ? `Press your switch to choose · Scan: ${secs(s.scanIntervalMs)}` : "Next switch moves · Select switch chooses"}</p><p>Choose a category below to change settings. Read all settings opens the complete settings report.</p></section>
        <dl class="kv settings-details">
          <dt>Input mode</dt><dd>${s.inputMode === 'one' ? 'One switch (automatic scanning)' : 'Two switches (Next and Select)'}</dd>
          <dt>Switch mapping</dt><dd>To review or change your switch mapping, open Test and calibrate.</dd>
          <dt>Scan speed</dt><dd>${secs(s.scanIntervalMs)} per item, first item ${secs(s.firstDwellMs)}</dd>
          <dt>Ignore repeat presses within</dt><dd>${s.debounceMs} ms</dd>
          <dt>Two-switch auto-advance</dt><dd>${s.twoSwitchAutoAdvance ? 'On' : 'Off'}</dd>
          <dt>Speech</dt><dd>${esc(app.speech.statusText())}</dd>
          <dt>Text size</dt><dd>${s.textSize}px</dd>
          <dt>High contrast</dt><dd>${s.highContrast ? 'On' : 'Off'}</dd>
          <dt>3D presentation</dt><dd>${s.graphicsEnabled ? 'On' : 'Off (static illustrations)'}</dd>
          <dt>Reduced motion</dt><dd>${s.reducedMotion ? 'On' : 'Off'}</dd>
          <dt>Sound effects</dt><dd>${s.muted ? 'Muted' : Math.round(s.sfxVolume * 100) + '%'}</dd>
          <dt>Hints</dt><dd>${s.hints ? 'On' : 'Off'}</dd>
          <dt>Crew voice lines</dt><dd>${s.crewVoice ? 'Announced' : 'Log only'}</dd>
        </dl>
        <p class="note">Settings are saved on this device and kept when you start a new expedition. ${app.keyboardNavigation ? "Return to the Hub and launch without keyboard mode to use switch scanning. Escape can cancel a dialog or return from a list." : "All decisions are available using your switches."}</p>`,
      menu: [
        ...(!app.keyboardNavigation ? [action(
          'set-mode',
          s.inputMode === 'one' ? 'One switch: change to two' : 'Two switches: change to one',
          () => setInputMode(app, s.inputMode === 'one' ? 'two' : 'one'),
          { description: s.inputMode === 'one' ? 'Use one switch to move and another to select.' : 'Automatic scanning with a single switch.' },
        ),
        group('set-g-controls', 'Switches and keys', [
          action('set-test', 'Test my switches', () => app.go(inputTestScreen(screen))),
          ...(!app.hubIntegrated ? [action('set-add-one', 'Add a one-switch key', capture('one')),
          action('set-add-next', 'Add a key for Next (two-switch)', capture('next')),
          action('set-add-select', 'Add a key for Select (two-switch)', capture('select')),
          action('set-reset-keys', 'Reset keys to defaults', () => {
            app.updateSettings({ oneSwitchKeys: [...DEFAULT_ONE_KEYS], nextKeys: [...DEFAULT_NEXT_KEYS], selectKeys: [...DEFAULT_SELECT_KEYS] });
            app.announce('Keys reset: Space or Enter for one switch; Space for Next and Enter for Select.');
          }, { confirm: { title: 'Reset keys?', body: 'All added keys will be removed. One switch: Space or Enter. Two switches: Space = Next, Enter = Select.', confirmLabel: 'Reset keys' } })] : []),
        ], app.hubIntegrated ? 'Test your switches. Key mapping is managed by the Hub.' : 'Test, add or reset switch keys.'),
        group('set-g-timing', 'Scanning and timing', [
          ...stepper('scanIntervalMs', 'scan', app.hubIntegrated?1000:SCAN_MIN, app.hubIntegrated?5000:SCAN_MAX, app.hubIntegrated?1000:SCAN_STEP, secs, 'Slower scanning', 'Faster scanning'),
          ...(app.hubIntegrated ? [action('set-hub-sensitivity', `Input sensitivity: ${s.debounceMs} ms (change)`,()=>{const levels=[50,100,200,300];const next=levels[(levels.indexOf(s.debounceMs)+1)%levels.length];set({debounceMs:next},`Input sensitivity ${next} milliseconds.`);})] : [...stepper('firstDwellMs', 'first item', SCAN_MIN, SCAN_MAX, SCAN_STEP, secs, 'Longer first-item pause', 'Shorter first-item pause'),
          ...stepper('debounceMs', 'ignore window', DEBOUNCE_MIN, DEBOUNCE_MAX, DEBOUNCE_STEP, (v) => `${v} ms`, 'Ignore repeats for longer', 'Ignore repeats for less time'),
          toggle('twoSwitchAutoAdvance', 'Two-switch auto-advance')]),
        ], 'Scan speed, first-item pause, repeat filtering.')] : []),
        group('set-g-speech', 'Speech and sound', [
          toggle('speechEnabled', 'Speech', {
            enabled: app.speech.available,
            disabledReason: 'Speech is not available in this browser.',
          }),
          toggle('speakDescriptions', 'Read costs and details aloud'),
          ...(!app.hubIntegrated?[toggle('holdScanForSpeech', 'Wait for speech before moving on')]:[]),
          toggle('crewVoice', 'Announce crew voice lines'),
          action('set-rate', `Speech rate: ${s.speechRate.toFixed(1)}× (change)`, () => {
            const order = [0.7, 1, 1.3, 1.6];
            const next = order[(order.indexOf(s.speechRate) + 1) % order.length] ?? 1;
            set({ speechRate: next }, `Speech rate ${next}.`);
          }),
          action('set-sfx', `Sound effects volume: ${Math.round(s.sfxVolume * 100)}% (change)`, () => {
            const order = [0, 0.2, 0.4, 0.7, 1];
            const i = order.findIndex((v) => Math.abs(v - s.sfxVolume) < 0.01);
            const next = order[(i + 1) % order.length];
            set({ sfxVolume: next }, `Sound effects ${Math.round(next * 100)} percent.`);
          }),
          ...(['masterVolume', 'musicVolume', 'ambienceVolume', 'uiVolume'] as const).map((k) => {
            const label = {masterVolume:'Master', musicVolume:'Music', ambienceVolume:'Ambience', uiVolume:'Interface'}[k];
            return action('set-' + k, label + ' volume: ' + Math.round(s[k]*100) + '% (change)', () => {
              const levels = [0, 0.2, 0.35, 0.45, 0.7, 1];
              const next = levels.find(v => v > s[k] + 0.001) ?? 0;
              set({ [k]: next }, label + ' volume ' + Math.round(next*100) + ' percent.');
            });
          }),
          toggle('focusCueEnabled', 'Focus sound'),
          toggle('duckMusicDuringSpeech', 'Lower music during speech'),
          toggle('muted', 'Mute all audio'),
          action('set-speech-vol', `Speech volume: ${Math.round(s.speechVolume * 100)}% (change)`, () => {
            const order = [0.4, 0.7, 1];
            const i = order.findIndex((v) => Math.abs(v - s.speechVolume) < 0.01);
            const next = order[(i + 1) % order.length];
            set({ speechVolume: next }, `Speech volume ${Math.round(next * 100)} percent.`);
          }),
        ], 'Speech, speech rate and volumes.'),
        group('set-g-display', 'Display', [
          action('set-text', `Text size: ${s.textSize}px (change)`, () => {
            const next = s.textSize === 18 ? 22 : s.textSize === 22 ? 26 : 18;
            set({ textSize: next }, `Text size ${next} pixels.`);
          }),
          toggle('highContrast', 'High contrast'),
          toggle('graphicsEnabled', '3D presentation'),
          ...(quality?[action('set-graphics-quality',quality.label(),()=>{quality.cycle();app.announce(quality.label());})]:[]),
          toggle('reducedMotion', 'Reduced motion'),
          toggle('hints', 'Hints'),
        ], 'Text size, contrast, motion, hints.'),
        action('set-back', backLabel, () => app.go(back)),
      ],
    };
    return view;
  };
  return screen;
}

// ------------------------------------------------------------------ input test

export function inputTestScreen(back: ScreenFn): ScreenFn {
  type Log = { accepted: number; ignored: number; last: string; lines: string[] };
  return (app) => {
    const log = (app.ui.inputTest ??= { accepted: 0, ignored: 0, last: 'None yet', lines: [] }) as Log;
    if (!app.ui.inputTestBound) {
      const fn = (code: string, r: PressResult) => {
        if (r.reason === 'unbound') return;
        if (r.accepted) log.accepted++;
        else log.ignored++;
        const what = r.command === 'next' ? 'Next' : 'Select';
        const why = r.accepted ? 'accepted' : r.reason === 'debounce' ? 'ignored (too soon after the last press)' : 'ignored (key held or repeating)';
        log.last = `${keyName(code)} → ${what}, ${why}`;
        log.lines.unshift(log.last);
        log.lines.length = Math.min(log.lines.length, 5);
        app.render();
      };
      app.rawListeners.add(fn);
      app.ui.inputTestBound = fn;
    }
    const leave = () => {
      const fn = app.ui.inputTestBound as ((c: string, r: PressResult) => void) | undefined;
      if (fn) app.rawListeners.delete(fn);
      delete app.ui.inputTestBound;
      delete app.ui.inputTest;
      delete app.ui.hitA;
      delete app.ui.hitB;
      app.go(back);
    };
    const s = app.settings;
    return {
      id: 'inputtest',
      title: 'Test your switches',
      backdrop: 'plain',
      body: `
        <p class="switch-test-instructions">Press your switches to check they register once. This does not change your expedition.</p>
        <p>${s.inputMode === 'one'
          ? `One-switch mode: ${esc(describeKeys(s.oneSwitchKeys))} selects the highlighted target.`
          : `Two-switch mode: ${esc(describeKeys(s.nextKeys))} = Next, ${esc(describeKeys(s.selectKeys))} = Select.`}</p>
        <dl class="kv switch-test-results">
          <dt>Accepted presses</dt><dd data-test="accepted">${log.accepted}</dd>
          <dt>Ignored presses</dt><dd data-test="ignored">${log.ignored}</dd>
          <dt>Last press</dt><dd data-test="last">${esc(log.last)}</dd>
          <dt>Target A selected</dt><dd>${(app.ui.hitA as number) ?? 0} times</dd>
          <dt>Target B selected</dt><dd>${(app.ui.hitB as number) ?? 0} times</dd>
        </dl>
        <ol class="press-log" aria-label="Recent presses">${log.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ol>`,
      menu: [
        action('test-a', 'Target A', () => {
          app.ui.hitA = ((app.ui.hitA as number) ?? 0) + 1;
          app.announce('Target A selected.');
        }),
        action('test-b', 'Target B', () => {
          app.ui.hitB = ((app.ui.hitB as number) ?? 0) + 1;
          app.announce('Target B selected.');
        }),
        action('test-back', 'Done testing', leave),
      ],
    };
  };
}

// ------------------------------------------------------------------ credits

export const creditsScreen: ScreenFn = (app) => ({
  id: 'credits',
  title: 'Credits',
  backdrop: 'plain',
  body: `
    <p><strong>DEAD SIGNAL</strong> — an accessible turn-based space survival game.</p>
    <p>Design specification: the DEAD SIGNAL build plan. Implementation: Claude (Anthropic), working from that plan. Starter art, portraits and ship interiors: original project art packs ART01–ART03.</p>
    <p>Setting: Dead Signal is set in <em>Ad Astra Per Aspera</em>, a shared canon of the SCP Foundation wiki (scp-wiki.wikidot.com/ad-astra-per-aspera-hub). The SCP Foundation, its Extrasolar Activities Division and the AAPA setting are the work of the SCP wiki's authors and are licensed under CC BY-SA 3.0. Dead Signal's story text builds on that canon and is shared under the same licence (CC BY-SA 3.0). This is an unofficial fan work.</p>
    <p>No third-party game art, no tracking, no accounts. Everything runs in your browser and saves on this device.</p>
    <p class="note">Built to be played with one or two switches. Physical switch testing by real players is still a required release step.</p>`,
  menu: [action('credits-back', 'Back to title', () => app.go(titleScreen))],
});
