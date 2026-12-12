/**
 * DS07b weapons through the real UI with switch input only (automated key events, not
 * physical switches). Starting saves are built with the game engine.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { dockStock } from '../../src/engine/equipment';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { ENCOUNTERS } from '../../src/content/encounters';
import { seedSettings, openHardware, twoSwitch } from './helpers';

/** In the Lantern Yard shop with scrap to spend. Seed chosen so the yard stocks the Ion Disruptor. */
function atDock(): GameState {
  const s = newGame({ seed: 2, difficulty: 'standard' });
  s.nodeId = 'lantern';
  s.visited.push('lantern');
  s.phase = 'encounter';
  s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  s.inventory.scrap = 30;
  return s;
}

/** At the Narrows choice with a weapon installed. */
function atNarrows(weapon: string): GameState {
  const s = newGame({ seed: 5, difficulty: 'standard' });
  s.nodeId = 'narrows';
  s.visited.push('kestrel', 'tamsin', 'narrows');
  s.phase = 'encounter';
  s.encounter = { id: 'ambush_narrows', sceneId: ENCOUNTERS.ambush_narrows.start, rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  s.equipment.weapon = weapon;
  s.equipment.cargo = { pulse_laser: 1 };
  return s;
}

async function loadSave(page: Page, s: GameState) {
  await seedSettings(page);
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds07b-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds07b-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
}

test.describe('DS07b weapons, switch only', () => {
  test('buy and install a weapon at the dock; the hold and scrap update; reload keeps it', async ({ page }) => {
    const s = atDock();
    const id = Object.keys(dockStock(s))[0];
    test.skip(id !== 'ion_disruptor', `seed stocks ${id}; update the seed`);
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await loadSave(page, s);
    await expect(page.locator('main')).toContainText('For sale: Ion Disruptor 8 scrap');
    await openHardware(page, 'hw-shop');
    await twoSwitch(page, 'hw-buy-ion_disruptor');
    await expect(page.locator('.modal')).toContainText('Pay 8 scrap (30 → 22)');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('#status')).toContainText('Scrap 22');
    await openHardware(page, 'hw-hold');
    await twoSwitch(page, 'hw-hold-ion_disruptor');
    await twoSwitch(page, 'hw-install-ion_disruptor');
    await expect(page.locator('.modal')).toContainText('Pulse Laser is removed and goes to the hold');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('[data-id=hw-hold-pulse_laser]')).toBeVisible();
    await openHardware(page, 'hw-fitted');
    await expect(page.locator('[data-id=hw-installed]')).toContainText('Installed: Ion Disruptor');

    await page.reload();
    await twoSwitch(page, 'title-continue');
    await twoSwitch(page, 'dock-more');
    await twoSwitch(page, 'enc-ship');
    await expect(page.locator('main')).toContainText('Ion Disruptor:');
    await expect(page.locator('main')).toContainText('Pulse Laser (1/8)');
    expect(errors).toEqual([]);
  });

  test('ion shot cancels the raider pulse, then the weapon cools down with a stated reason', async ({ page }) => {
    await loadSave(page, atNarrows('ion_disruptor'));
    await twoSwitch(page, 'ch-fight');
    await expect(page.locator('h1')).toHaveText('Combat — round 1');
    await expect(page.locator('[data-id=c-attack]')).toContainText('Ion Disruptor');
    await twoSwitch(page, 'c-attack');
    await twoSwitch(page, 'c-fire');
    // Hull only: an ion weapon cannot target systems.
    await expect(page.locator('[data-id=o--kind-fire-target-weapons-]')).toHaveCount(0);
    await twoSwitch(page, 'o--kind-fire-target-hull-');
    await expect(page.locator('main')).toContainText('is cancelled this round');
    await twoSwitch(page, 'c-commit');
    // One CP is left unused, so the game asks first.
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    await expect(page.locator('#status')).toContainText('Hull 30/30');
    await expect(page.locator('[data-id=c-attack]')).toContainText('cooling down: ready in round 3');
  });
});
