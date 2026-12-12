/**
 * DS06 survival systems through the real UI with switch input only (automated key
 * events, not physical switches). The starting saves are built with the game engine
 * itself so each test begins at the situation under test.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame, resolve } from '../../src/engine/game';
import { addHazard } from '../../src/engine/core';
import type { GameAction, GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { focusedId, seedSettings, twoSwitch } from './helpers';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

function atNarrowsFight(): GameState {
  let s = newGame({ seed: 4242, difficulty: 'standard' });
  s = run(s, { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  s = run(s, { type: 'JUMP', to: 'tamsin' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  return run(s, { type: 'JUMP', to: 'narrows' }, { type: 'CHOOSE', choiceId: 'fight' });
}

async function loadSave(page: Page, s: GameState) {
  await seedSettings(page);
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds06-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds06-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
  if (await page.locator('[data-id=opening-skip]').count()) await twoSwitch(page, 'opening-skip');
}

const status = (page: Page) => page.locator('#status');

test.describe('DS06 survival, switch only', () => {
  test('two switches: put out a fire and seal a breach in combat', async ({ page }) => {
    const s = atNarrowsFight();
    addHazard(s, [], 'engines', 'fire');
    addHazard(s, [], 'cargo', 'breach');
    await loadSave(page, s);
    await expect(page.locator('h1')).toHaveText('Combat — round 1');
    await expect(status(page)).toContainText('Fire in Engines');
    await expect(status(page)).toContainText('Hull breach in Cargo');
    await expect(page.locator('.proj')).toContainText('Fires and breaches cost 3 oxygen');

    await twoSwitch(page, 'c-ops');
    await twoSwitch(page, 'c-hazard');
    await twoSwitch(page, 'c-hz-fire-engines');
    await twoSwitch(page, 'o--kind-control-system-engines-hazard-fire-crewId-ivo-');
    await twoSwitch(page, 'c-ops');
    await twoSwitch(page, 'c-hazard');
    await twoSwitch(page, 'c-hz-breach-cargo');
    await twoSwitch(page, 'o--kind-control-system-cargo-hazard-breach-crewId-mara-');
    expect(await focusedId(page)).toBe('c-commit');
    await twoSwitch(page, 'c-commit');

    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    await expect(status(page)).not.toContainText('Fire in');
    await expect(status(page)).not.toContainText('breach');
    await expect(page.locator('.logbox')).toContainText('puts out the fire in Engines');
  });

  test('two switches: the jump preview warns about a breach, and Ship seals it for free', async ({ page }) => {
    const s = newGame({ seed: 99, difficulty: 'standard' });
    addHazard(s, [], 'cargo', 'breach');
    await loadSave(page, s);
    await expect(page.locator('h1')).toHaveText('Bridge');
    await expect(page.locator('#hint, .hint').first()).toContainText(/breach/i);

    await twoSwitch(page, 'br-nav');
    await twoSwitch(page, 'nav-kestrel');
    await expect(page.getByRole('dialog')).toContainText('breach in Cargo will vent 2 oxygen');
    expect(await focusedId(page)).toBe('confirm-cancel');
    await twoSwitch(page, 'confirm-cancel');
    await twoSwitch(page, 'back-main');

    await twoSwitch(page, 'br-ship');
    await twoSwitch(page, 'ship-hazard');
    await twoSwitch(page, 'hz-breach-cargo');
    await expect(status(page)).not.toContainText('breach');
    await expect(page.locator('.sys-table')).not.toContainText('BREACHED');
  });

  test('two switches: a destroyed bridge with no parts is field-patched, so the ship can jump again', async ({ page }) => {
    const s = newGame({ seed: 5, difficulty: 'standard' });
    s.ship.systems.bridge.integrity = 0;
    s.inventory.parts = 0;
    await loadSave(page, s);
    await twoSwitch(page, 'br-ship');
    await twoSwitch(page, 'ship-repair');
    await twoSwitch(page, 'rp-bridge');
    await expect(page.locator('.sys-table')).toContainText('damaged (1/3)');
    // The general field patch is still available (DSQA01), so the repair list stays open.
    await twoSwitch(page, '__back');
    await twoSwitch(page, 'back-main');
    await twoSwitch(page, 'br-nav');
    await twoSwitch(page, 'nav-kestrel');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('h1')).toHaveText('Wreck of the Kestrel');
  });
});
