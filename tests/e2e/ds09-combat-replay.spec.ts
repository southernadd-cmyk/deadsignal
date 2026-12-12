/** DS09-5: real engine round replay with keyboard-emulated switches, not physical hardware. */
import { expect, test, type Page } from '@playwright/test';
import { newGame, resolve } from '../../src/engine/game';
import type { GameAction, GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch, oneSwitch } from './helpers';

function atCombat(): GameState {
  let s = newGame({ seed: 42, difficulty: 'standard' });
  const actions: GameAction[] = [
    { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' },
    { type: 'JUMP', to: 'tamsin' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' },
    { type: 'JUMP', to: 'narrows' }, { type: 'CHOOSE', choiceId: 'fight' },
  ];
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw Error(r.error);
    s = r.state;
  }
  if (!s.combat) throw Error('Expected combat');
  s.combat.queued = [{ kind: 'fire', target: 'hull' }, { kind: 'brace' }];
  return s;
}

async function load(page: Page, s: GameState, patch: Record<string, unknown> = {}) {
  await seedSettings(page, patch);
  await page.addInitScript(raw => {
    if (!sessionStorage.getItem('ds09-5-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds09-5-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  if (patch.inputMode === 'one') await oneSwitch(page, 'title-continue');
  else await twoSwitch(page, 'title-continue');
}

test.describe('DS09-5 combat replay, no change to game controls', () => {
  test('two switches commit once, play the exact round and skip without another engine action', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await load(page, atCombat());
    await expect(page.locator('h1')).toHaveText('Combat — round 1');
    await twoSwitch(page, 'c-commit');
    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    await expect(page.locator('#scene-zone')).toBeVisible();
    await expect(page.locator('#scene-subtitle')).toContainText('resolved actions');
    await twoSwitch(page, 'c-plan');
    await expect(page.locator('[data-id="c-replay"]')).toContainText('Skip combat animation');
    const savedBeforeSkip = await page.evaluate(() => localStorage.getItem('deadsignal.save.expedition.current'));
    await twoSwitch(page, 'c-replay');
    await expect(page.locator('[data-id="c-replay"]')).toContainText('Repeat last round report');
    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    expect(await page.evaluate(() => localStorage.getItem('deadsignal.save.expedition.current'))).toBe(savedBeforeSkip);
    expect(errors).toEqual([]);
  });

  test('one switch in reduced motion shows final frame and a reachable skip button', async ({ page }) => {
    await load(page, atCombat(), { inputMode: 'one', reducedMotion: true, scanIntervalMs: 1100, firstDwellMs: 1100 });
    // The initial save was selected with two-switch helper; now use one-switch only.
    // Input mode is one-switch, so reaching the combat action is fully scanner-driven.
    await oneSwitch(page, 'c-commit');
    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    await expect(page.locator('#scene-dialogue')).toContainText('Replay complete.');
    await oneSwitch(page, 'c-plan');
    await expect(page.locator('[data-id="c-replay"]')).toContainText('Skip combat animation');
    await oneSwitch(page, 'c-replay');
    await expect(page.locator('[data-id="c-replay"]')).toContainText('Repeat last round report');
  });

  test('graphics-off keeps the original immediate turn progression', async ({ page }) => {
    await load(page, atCombat(), { graphicsEnabled: false });
    await twoSwitch(page, 'c-commit');
    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    await expect(page.locator('#scene-zone')).toBeHidden();
    await expect(page.locator('[data-id="replay-skip"]')).toHaveCount(0);
  });

  test('victory saves immediately, battle visuals do not rerun the reward and Skip works', async ({ page }) => {
    const s = atCombat();
    s.combat!.enemy.hull = 2;
    s.combat!.enemy.shield = 0;
    await load(page, s);
    await twoSwitch(page, 'c-commit');
    await expect(page.locator('#scene-subtitle')).toContainText('resolved actions');
    await expect(page.locator('[data-id="replay-skip"]')).toBeVisible();
    const saveBefore = await page.evaluate(() => localStorage.getItem('deadsignal.save.expedition.current'));
    await twoSwitch(page, 'replay-skip');
    expect(await page.evaluate(() => localStorage.getItem('deadsignal.save.expedition.current'))).toBe(saveBefore);
    await expect(page.locator('#scene-zone')).toBeVisible();
  });
});
