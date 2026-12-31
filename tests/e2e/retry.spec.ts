/** Retry after defeat: the lost fight, the last dock, and closing the game in between. */
import { expect, test, type Page } from '@playwright/test';
import { startEncounter } from '../../src/engine/encounter';
import { newGame, resolve } from '../../src/engine/game';
import { nextRestorePoints, type RestorePoints } from '../../src/engine/retry';
import { Rng } from '../../src/engine/rng';
import type { GameAction, GameState } from '../../src/engine/types';
import { unwrap, wrap } from '../../src/storage/save';
import { focusedId, oneSwitch, seedSettings, twoSwitch } from './helpers';

const KEY = 'deadsignal.save.expedition.current';
const h1 = (page: Page) => page.locator('h1#screen-title');
const saved = async (page: Page) => unwrap((await page.evaluate((k) => localStorage.getItem(k), KEY))!).state!;

/** Dock, undock, then fight the gate guardian without defending, until one round from the end. */
function nearlyLost(): { s: GameState; retry: RestorePoints } {
  let s = newGame({ seed: 4, difficulty: 'standard', mode: 'campaign' });
  let retry: RestorePoints = {};
  const play = (a: GameAction) => {
    const r = resolve(s, a);
    if (r.error) throw Error(r.error);
    retry = nextRestorePoints(retry, s, r.state);
    s = r.state;
  };
  s.narrative.push('opening', 'departure');
  s.nodeId = 'the_drift:branch_a';
  s.phase = 'bridge';
  s.encounter = null;
  play({ type: 'JUMP', to: 'the_drift:dock' });
  play({ type: 'LEAVE' });
  s = structuredClone(s);
  s.nodeId = 'the_drift:gate';
  startEncounter(s, [], 'c06_s1_gate', new Rng(3));
  play({ type: 'CHOOSE', choiceId: 'fight' });
  while (resolve(s, { type: 'COMMIT' }).state.phase === 'combat') play({ type: 'COMMIT' });
  return { s, retry };
}
async function open(page: Page, raw: string, settings: Record<string, unknown> = {}) {
  await seedSettings(page, { speechEnabled: false, musicVolume: 0, ...settings });
  await page.addInitScript(({ k, v }) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, { k: KEY, v: raw });
  await page.goto('./');
}
async function loseTheFight(page: Page) {
  await twoSwitch(page, 'title-continue');
  await twoSwitch(page, 'c-commit');
  await twoSwitch(page, 'confirm-ok');
  await expect(h1(page)).toHaveText('Debrief: expedition lost');
}
/** The debrief's own choices (the last round's animation adds a passing Skip button). */
const choices = (page: Page) => page.locator('#menu [data-scan]').evaluateAll((all) => all.map((e) => (e as HTMLElement).dataset.id!).filter((id) => id.startsWith('db-')));

/** The extra choices must not push the result off the screen or shuffle the buttons. */
const resultIsReadable = (page: Page) => page.evaluate(() => {
  const el = document.querySelector('.ending-title')!, r = el.getBoundingClientRect(), p = el.closest('#screen-body')!.getBoundingClientRect();
  const left = [...document.querySelectorAll('#menu .act')].map((b) => b.getBoundingClientRect());
  return r.height > 0 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1 && el.checkVisibility()
    && left.every((b, i) => i === 0 || (b.top === left[i - 1].top && b.left > left[i - 1].left));
});

test('two switches: lose, close the game, come back and try the fight again', async ({ page }) => {
  // The game's own space inside the hub at 1366x768.
  await page.setViewportSize({ width: 1358, height: 713 });
  const { s, retry } = nearlyLost();
  await open(page, wrap(s, retry));
  await loseTheFight(page);
  await expect(page.locator('[data-id="replay-skip"]')).toBeVisible();
  await expect.poll(() => resultIsReadable(page)).toBe(true);
  expect(await choices(page)).toEqual(['db-retry-fight', 'db-retry-dock', 'db-new', 'db-title']);
  await page.reload();
  await twoSwitch(page, 'title-continue');
  await expect(page.locator('[data-id="db-retry-fight"] .act-label')).toHaveText('Try this fight again');
  await twoSwitch(page, 'db-retry-fight');
  await expect(h1(page)).toHaveText('Combat — round 1');
  expect(await saved(page)).toEqual(retry.fight);
  // The lost attempt's orders are not carried over.
  await expect(page.locator('[data-id="c-repeat"]')).toHaveCount(0);
});

test('one switch: return to the last dock, as it was on arrival', async ({ page }) => {
  const { s, retry } = nearlyLost();
  await open(page, wrap(resolve(s, { type: 'COMMIT' }).state, retry), { inputMode: 'one', scanIntervalMs: 1000, firstDwellMs: 1000 });
  await oneSwitch(page, 'title-continue');
  await oneSwitch(page, 'db-retry-dock');
  await expect(page.locator('#app')).toHaveAttribute('data-screen', /dock/);
  expect(await saved(page)).toEqual(retry.dock);
});

test('returning to the title or looking at a new expedition keeps the retry until it is replaced', async ({ page }) => {
  const { s, retry } = nearlyLost();
  await open(page, wrap(s, retry));
  await loseTheFight(page);
  await twoSwitch(page, 'db-new');
  await expect(h1(page)).toHaveText('New expedition');
  await twoSwitch(page, 'launch-back');
  await twoSwitch(page, 'title-continue');
  await twoSwitch(page, 'db-title');
  await twoSwitch(page, 'title-continue');
  expect(await choices(page)).toContain('db-retry-fight');
});

test('a defeat saved by the earlier version opens without the retry choices', async ({ page }) => {
  await open(page, wrap(resolve(nearlyLost().s, { type: 'COMMIT' }).state));
  await twoSwitch(page, 'title-continue');
  await expect(h1(page)).toHaveText('Debrief: expedition lost');
  expect(await choices(page)).toEqual(['db-new', 'db-title']);
  await twoSwitch(page, 'db-title');
  await expect(page.locator('[data-id="title-continue"]')).toHaveAttribute('aria-disabled', 'true');
});

for (const v of [{ width: 1366, height: 768, textSize: 18 }, { width: 1358, height: 713, textSize: 18 }, { width: 1024, height: 768, textSize: 18 }, { width: 390, height: 773, textSize: 18 }, { width: 360, height: 669, textSize: 26 }, { width: 732, height: 312, textSize: 18 }]) {
  test(`all four choices fit at ${v.width}x${v.height}, text ${v.textSize}`, async ({ page }) => {
    await page.setViewportSize({ width: v.width, height: v.height });
    const { s, retry } = nearlyLost();
    await open(page, wrap(resolve(s, { type: 'COMMIT' }).state, retry), { textSize: v.textSize });
    await twoSwitch(page, 'title-continue');
    await expect(page.locator('#menu .act')).toHaveCount(4);
    if (v.width > 1100) {
      expect(await resultIsReadable(page)).toBe(true);
    }
    const cut = await page.locator('#menu .act').evaluateAll((all) => all.filter((b) => {
      const r = b.getBoundingClientRect();
      return r.top < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || b.scrollHeight > b.clientHeight + 2;
    }).map((b) => b.textContent));
    expect(cut).toEqual([]);
    expect(await focusedId(page)).toBeTruthy();
  });
}
