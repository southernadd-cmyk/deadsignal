/**
 * DS07b-2 utility modules through the real UI with switch input only (automated key events,
 * not physical switches). Starting saves are built with the game engine.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { ENCOUNTERS } from '../../src/content/encounters';
import { seedSettings, openHardware, twoSwitch } from './helpers';

/** In the Lantern Yard shop. The yard's stock is stored in the save, so it is fixed. */
function atDock(): GameState {
  const s = newGame({ seed: 4, difficulty: 'standard' });
  s.nodeId = 'lantern';
  s.visited.push('lantern');
  s.phase = 'encounter';
  s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  s.equipment.stock.lantern = { needle_laser: 1, shield_pulse: 1 };
  s.inventory.scrap = 20;
  return s;
}

/** At the Narrows choice with a module installed. */
function atNarrows(module: string, patch: (s: GameState) => void = () => undefined): GameState {
  const s = newGame({ seed: 4, difficulty: 'standard' });
  s.nodeId = 'narrows';
  s.visited.push('kestrel', 'tamsin', 'narrows');
  s.phase = 'encounter';
  s.encounter = { id: 'ambush_narrows', sceneId: ENCOUNTERS.ambush_narrows.start, rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  s.equipment.utility = module;
  patch(s);
  return s;
}

async function loadSave(page: Page, s: GameState) {
  await seedSettings(page);
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds07b2-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds07b2-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
}

test.describe('DS07b utility modules, switch only', () => {
  test('buy a module, install it in the empty slot, remove it again', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await loadSave(page, atDock());
    await expect(page.locator('main')).toContainText('no utility module');
    await openHardware(page, 'hw-shop');
    await expect(page.locator('[data-id=hw-buy-shield_pulse]')).toContainText('Restores 3 shield before the enemy acts');
    await twoSwitch(page, 'hw-buy-shield_pulse');
    await twoSwitch(page, 'confirm-ok');
    await openHardware(page, 'hw-hold');
    await twoSwitch(page, 'hw-hold-shield_pulse');
    await twoSwitch(page, 'hw-install-shield_pulse');
    await expect(page.locator('.modal')).toContainText('It leaves the hold');
    await twoSwitch(page, 'confirm-ok');
    await openHardware(page, 'hw-fitted');
    await expect(page.locator('[data-id=hw-installed]')).toContainText('Pulse Laser and Shield Pulse');
    await twoSwitch(page, 'hw-remove-module');
    await expect(page.locator('.modal')).toContainText('The utility slot will be empty');
    await twoSwitch(page, 'confirm-ok');
    await openHardware(page, 'hw-hold');
    await expect(page.locator('[data-id=hw-hold-shield_pulse]')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('decoy sits with Brace, cancels the hit, replaces Brace, and is then used up', async ({ page }) => {
    await loadSave(page, atNarrows('decoy_projector'));
    await twoSwitch(page, 'ch-fight');
    await expect(page.locator('[data-id=c-defend]')).toContainText('Decoy Projector');
    await twoSwitch(page, 'c-defend');
    await twoSwitch(page, 'o--kind-module-module-decoy-projector-');
    // Brace is now disabled with a reason: the decoy replaces it.
    await twoSwitch(page, 'c-defend');
    await expect(page.locator('[data-id=o--kind-brace-]')).toContainText('replaces Brace');
    await twoSwitch(page, '__back');
    await expect(page.locator('main')).toContainText('Decoy Projector −4');
    await twoSwitch(page, 'c-commit');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    await expect(page.locator('#status')).toContainText('Hull 30/30');
    await twoSwitch(page, 'c-defend');
    await expect(page.locator('[data-id=o--kind-module-module-decoy-projector-]')).toContainText('used up for this fight');
  });

  test('repair drone: choose a damaged room from the list, part spent on commit', async ({ page }) => {
    await loadSave(page, atNarrows('repair_drone', (s) => {
      s.ship.systems.engines.integrity = 1;
      s.inventory.parts = 2;
    }));
    await twoSwitch(page, 'ch-fight');
    await twoSwitch(page, 'c-tactics');
    await twoSwitch(page, 'c-mod');
    await expect(page.locator('[data-id=o--kind-module-module-repair-drone-system-engines-]')).toContainText('Repair Engines (1/3)');
    await twoSwitch(page, 'o--kind-module-module-repair-drone-system-engines-');
    await expect(page.locator('#status')).toContainText('Parts 2');
    await twoSwitch(page, 'c-commit');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('#status')).toContainText('Parts 1');
    await expect(page.locator('#log, main')).toContainText('Engines repaired: integrity 1 → 3');
  });
});
