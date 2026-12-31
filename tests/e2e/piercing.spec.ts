/** The Quarantine Eye's piercing shot: the warning on screen and in speech, and an exact forecast. */
import { expect, test, type Page } from '@playwright/test';
import { startCombat } from '../../src/engine/combat';
import { startEncounter } from '../../src/engine/encounter';
import { newGame, resolve } from '../../src/engine/game';
import { Rng } from '../../src/engine/rng';
import type { Difficulty, GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { oneSwitch, seedSettings, twoSwitch } from './helpers';

test.use({ launchOptions: { args: ['--mute-audio'] }, viewport: { width: 1358, height: 713 } });

/** Two rounds in: the next commit brings the round where the Eye shows its discharge. */
function beforeDischarge(difficulty: Difficulty = 'standard'): GameState {
  let s = newGame({ seed: 4, difficulty, mode: 'campaign' });
  s.narrative.push('opening', 'departure');
  s.sectorId = 'the_shattered_relay';
  s.nodeId = 'the_shattered_relay:gate';
  startEncounter(s, [], 'c06_s2_gate', new Rng(3));
  startCombat(s, [], 'quarantine_eye', new Rng(3));
  for (const a of [{ type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' }] as const) s = resolve(s, a).state;
  return s;
}
async function open(page: Page, s: GameState, settings: Record<string, unknown> = {}) {
  await seedSettings(page, { speechEnabled: true, musicVolume: 0, sfxVolume: 0, ...settings });
  await page.addInitScript((raw) => {
    localStorage.setItem('deadsignal.save.expedition.current', raw);
    const w = window as unknown as { spoken: string[] };
    w.spoken = [];
    window.speechSynthesis.speak = (u) => { w.spoken.push(u.text); setTimeout(() => u.dispatchEvent(new Event('end')), 0); };
    window.speechSynthesis.cancel = () => {};
  }, wrap(s));
  await page.goto('./');
}
const spoken = (page: Page) => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join(' '));
const line = (page: Page) => page.locator('.combat-essentials');

test('two switches: the warning is shown and spoken, and the forecast comes true', async ({ page }) => {
  await open(page, beforeDischarge());
  await twoSwitch(page, 'title-continue');
  await expect(line(page)).toBeVisible();
  await expect(line(page)).not.toContainText('PIERCES');
  await twoSwitch(page, 'c-commit');
  await twoSwitch(page, 'confirm-ok');
  await expect(line(page)).toContainText('Isolation discharge, 7 damage at Reactor, PIERCES SHIELDS');
  await expect(line(page)).toBeVisible();
  await expect.poll(() => spoken(page)).toContain('Pierces shields: they stop only 1. Brace and evade both reduce it.');
  // The whole line fits: nothing of the warning or the forecast is cut off.
  expect(await line(page).evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  await expect(line(page)).toContainText('your hull 30 → 24');
  await twoSwitch(page, 'c-defend');
  await twoSwitch(page, 'o--kind-brace-');
  await expect(line(page)).toContainText('your hull 30 → 27');
  await twoSwitch(page, 'c-commit');
  await twoSwitch(page, 'confirm-ok');
  await expect(line(page)).toContainText('your hull 27 →');
  await expect.poll(() => spoken(page)).toContain('The rest pierces them. Hull takes 3 (hull 27/30).');
});

const discharge = (d: Difficulty) => resolve(beforeDischarge(d), { type: 'COMMIT' }).state;

test('one switch: the same warning on a loaded save', async ({ page }) => {
  await open(page, discharge('standard'), { inputMode: 'one', scanIntervalMs: 1000, firstDwellMs: 1000 });
  await oneSwitch(page, 'title-continue');
  await expect(line(page)).toContainText('PIERCES SHIELDS');
});

test('Hard has the same warning; Story is as it was', async ({ page }) => {
  await open(page, discharge('hard'));
  await twoSwitch(page, 'title-continue');
  await expect(line(page)).toContainText('Isolation discharge, 8 damage at Reactor, PIERCES SHIELDS');
  await expect(line(page)).toContainText('your hull 30 → 23');
  // The newest seed wins: each open() adds a script that runs after the last one.
  await open(page, discharge('story'));
  await twoSwitch(page, 'title-continue');
  await expect(line(page)).toContainText('Isolation discharge, 6 damage at Reactor');
  await expect(line(page)).not.toContainText('PIERCES');
});
