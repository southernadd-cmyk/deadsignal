/**
 * DS07b-3 ship upgrades through the real UI with switch input only (automated key events,
 * not physical switches). Starting saves are built with the game engine.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, openHardware, twoSwitch } from './helpers';

/** In the Lantern Yard shop with a fixed stock and hold. */
function atDock(): GameState {
  const s = newGame({ seed: 6, difficulty: 'standard' });
  s.nodeId = 'lantern';
  s.visited.push('lantern');
  s.phase = 'encounter';
  s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  s.equipment.stock.lantern = { reinforced_hull: 1 };
  s.equipment.cargo = { efficient_thrusters: 1, capacitor_bank: 1 };
  s.inventory.scrap = 20;
  return s;
}

async function loadSave(page: Page, s: GameState) {
  await seedSettings(page);
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds07b3-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds07b3-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
}

test.describe('DS07b ship upgrades, switch only', () => {
  test('install upgrades on two mounts: caps grow empty, a third is refused with a reason, thrusters cut a jump', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await loadSave(page, atDock());
    await openHardware(page, 'hw-shop');
    await twoSwitch(page, 'hw-buy-reinforced_hull');
    await twoSwitch(page, 'confirm-ok');
    await openHardware(page, 'hw-hold');
    await twoSwitch(page, 'hw-hold-reinforced_hull');
    await twoSwitch(page, 'hw-install-reinforced_hull');
    await expect(page.locator('.modal')).toContainText('New capacity starts empty');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('#status')).toContainText('Hull 30/34');

    await twoSwitch(page, 'hw-hold-efficient_thrusters');
    await twoSwitch(page, 'hw-install-efficient_thrusters');
    await twoSwitch(page, 'confirm-ok');

    // Both mounts used: the capacitor cannot go on, and says why (the scanner skips it).
    await expect(page.locator('[data-id=hw-hold-capacitor_bank]')).toContainText('Both upgrade mounts are in use');

    await twoSwitch(page, '__back');
    await twoSwitch(page, '__back');
    await twoSwitch(page, 'dock-leave');
    await twoSwitch(page, 'br-nav');
    await expect(page.locator('[data-id=nav-kappa-thrust]')).toContainText('0 fuel');
    await twoSwitch(page, 'nav-kappa-thrust');
    await expect(page.locator('.modal')).toContainText('Uses the discount for this sector');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('#status')).toContainText('Fuel 8');
    expect(errors).toEqual([]);
  });
});
