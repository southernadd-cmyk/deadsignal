/** Sector threats: each cost is shown and spoken before it is paid, and the result says what changed. */
import { expect, test, type Page } from '@playwright/test';
import { startEncounter } from '../../src/engine/encounter';
import { makeCrew } from '../../src/content/crew';
import { newGame } from '../../src/engine/game';
import { Rng } from '../../src/engine/rng';
import type { Difficulty, GameState } from '../../src/engine/types';
import { unwrap, wrap } from '../../src/storage/save';
import { oneSwitch, seedSettings, twoSwitch } from './helpers';

test.use({ launchOptions: { args: ['--mute-audio'] }, viewport: { width: 1358, height: 713 } });

const KEY = 'deadsignal.save.expedition.current';
const SHOTS = process.env.SHOTS;
const shot = async (page: Page, name: string) => { if (SHOTS) { await page.waitForTimeout(1200); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const saved = async (page: Page) => unwrap((await page.evaluate((k) => localStorage.getItem(k), KEY))!).state!;
const spoken = (page: Page) => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join(' '));
/** What is on screen now, wherever the layout puts it. */
const seen = (page: Page) => page.evaluate(() => (document.querySelector('#app') as HTMLElement).innerText);

function at(sector: string, node: string, encounter: string, difficulty: Difficulty, done = false): GameState {
  const s = newGame({ seed: 4, difficulty, mode: 'campaign' });
  s.narrative.push('opening', 'departure');
  s.sectorId = sector;
  s.nodeId = `${sector}:${node}`;
  s.visited.push(s.nodeId);
  s.stats.jumps = 5;
  startEncounter(s, [], encounter, new Rng(3));
  if (done) { s.encounter!.done = true; s.phase = 'bridge'; }
  return s;
}
async function open(page: Page, s: GameState, settings: Record<string, unknown> = {}) {
  await seedSettings(page, { speechEnabled: true, musicVolume: 0, sfxVolume: 0, ...settings });
  await page.addInitScript(({ k, raw }) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, raw);
    const w = window as unknown as { spoken: string[] };
    w.spoken = [];
    window.speechSynthesis.speak = (u) => { w.spoken.push(u.text); setTimeout(() => u.dispatchEvent(new Event('end')), 0); };
    window.speechSynthesis.cancel = () => {};
  }, { k: KEY, raw: wrap(s) });
  await page.goto('./');
}

test('two switches: the Warden shows its price on the way, at the gate and before it is paid', async ({ page }) => {
  await open(page, at('the_drift', 'archive', 'c06_s1_archive', 'standard', true));
  await twoSwitch(page, 'title-continue');
  await twoSwitch(page, 'br-nav');
  await expect.poll(() => seen(page)).toContain('An escort costs up to 3 supplies; the echo map gives free passage; or you can fight.');
  await shot(page, 'threat-1-warden-1-warning');
  await twoSwitch(page, 'nav-the_drift:gate');
  await twoSwitch(page, 'confirm-ok');
  const before = (await saved(page)).inventory.supplies;
  await expect.poll(() => seen(page)).toContain(`Costs 3 supplies (${before} → ${before - 3})`);
  await shot(page, 'threat-1-warden-2-choice');
  await twoSwitch(page, 'ch-escort');
  await expect(page.locator('[data-id="confirm-ok"]')).toBeVisible();
  await expect.poll(() => seen(page)).toContain(`Costs 3 supplies (${before} → ${before - 3})`);
  await shot(page, 'threat-1-warden-3-confirm');
  expect((await saved(page)).inventory.supplies).toBe(before);
  await twoSwitch(page, 'confirm-ok');
  await expect.poll(() => seen(page)).toContain('We take three crates for the quarantine stores.');
  await expect.poll(() => seen(page)).toContain(`−3 supplies (${before} → ${before - 3}).`);
  await expect.poll(() => spoken(page)).toContain('I stopped asking who they feed.');
  await shot(page, 'threat-1-warden-4-result');
  // Closing the game and coming back charges nothing more.
  await page.reload();
  await twoSwitch(page, 'title-continue');
  await twoSwitch(page, 'enc-continue');
  expect((await saved(page)).inventory.supplies).toBe(before - 3);
});

test('one switch: the Eye asks before its scan damages the shields', async ({ page }) => {
  await open(page, at('the_shattered_relay', 'archive', 'c06_s2_archive', 'hard', true), { inputMode: 'one', scanIntervalMs: 1000, firstDwellMs: 1000 });
  await oneSwitch(page, 'title-continue');
  await oneSwitch(page, 'br-nav');
  await expect.poll(() => seen(page)).toContain('An escort does 2 damage to your shield system');
  await shot(page, 'threat-2-eye-1-warning');
  await oneSwitch(page, 'nav-the_shattered_relay:gate');
  await oneSwitch(page, 'confirm-ok');
  await expect.poll(() => seen(page)).toContain('Costs 2 shield system integrity (3 → 1 of 3)');
  await shot(page, 'threat-2-eye-2-choice');
  await oneSwitch(page, 'ch-escort');
  await expect(page.locator('[data-id="confirm-ok"]')).toBeVisible();
  await shot(page, 'threat-2-eye-3-confirm');
  await oneSwitch(page, 'confirm-ok');
  await expect.poll(() => seen(page)).toContain('It is thorough. It is not gentle.');
  await expect.poll(() => seen(page)).toContain('Shield system integrity 3 → 1 of 3.');
  await shot(page, 'threat-2-eye-4-result');
});

test('two switches: the Cadence is announced before the crossing and reported on arrival', async ({ page }) => {
  const s = at('the_shattered_relay', 'exit', 'c06_s2_exit', 'standard', true);
  s.crew.push(makeCrew('kit'), makeCrew('dax'));
  s.crew[0].fatigue = 3;
  await open(page, s);
  await twoSwitch(page, 'title-continue');
  await expect.poll(() => seen(page)).toContain('The Cadence ahead: everyone gains 2 fatigue on arrival.');
  // The whole warning is readable on the bridge itself, and is spoken.
  const warning = page.locator('.bridge-alert-summary', { hasText: 'The Cadence ahead' });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText('That leaves Mara Venn too tired to use skills');
  expect(await warning.evaluate((e) => { const r = e.getBoundingClientRect(), p = e.closest('#screen-body')!.getBoundingClientRect(); return r.bottom <= p.bottom + 1; })).toBe(true);
  await expect.poll(() => spoken(page)).toContain('The Cadence ahead: everyone gains 2 fatigue on arrival.');
  await shot(page, 'threat-3-cadence-1-warning');
  await twoSwitch(page, 'br-next');
  await expect.poll(() => seen(page)).toContain('Nobody sleeps on the way in. Kit is tapping a rhythm on the bulkhead. So is Dax, two decks down. Neither can hear the other.');
  await expect.poll(() => seen(page)).toContain('The Cadence: fatigue +2');
  await expect.poll(() => spoken(page)).toContain('Neither can hear the other.');
  expect((await saved(page)).crew.map((c) => c.fatigue)).toEqual([5, 2, 2, 2, 2]);
  await shot(page, 'threat-3-cadence-2-result');
  await page.reload();
  await twoSwitch(page, 'title-continue');
  await expect.poll(() => seen(page)).toContain('Nobody sleeps on the way in.');
  expect((await saved(page)).crew.map((c) => c.fatigue)).toEqual([5, 2, 2, 2, 2]);
});

test('Story is as it was: one press for a free escort', async ({ page }) => {
  await open(page, at('the_drift', 'gate', 'c06_s1_gate', 'story'));
  await twoSwitch(page, 'title-continue');
  await expect.poll(() => seen(page)).toContain('No cost or combat salvage; crossing opens.');
  await twoSwitch(page, 'ch-escort');
  await expect(page.locator('[data-id="enc-continue"]')).toBeVisible();
  expect(await seen(page)).not.toContain('three crates');
});
