/**
 * DS07b-5 crew gear through the real UI with switch input only (automated key events,
 * not physical switches). The starting save is built with the game engine.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, openHardware, twoSwitch } from './helpers';

async function loadSave(page: Page, s: GameState) {
  await seedSettings(page);
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds07b5-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds07b5-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
}

test.describe('DS07b crew gear, switch only', () => {
  test('buy gear, give it to the pilot, see it and its suppression on the crew screen', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const s = newGame({ seed: 21, difficulty: 'standard' });
    s.nodeId = 'lantern';
    s.visited.push('kestrel', 'tamsin', 'narrows', 'lantern');
    s.phase = 'encounter';
    s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    s.inventory.scrap = 20;
    s.equipment.stock = { lantern: { pilot_harness: 1 } };
    const [mara, ivo] = s.crew;
    s.equipment.gear = { [ivo.id]: 'medical_satchel' };
    ivo.morale = 1;
    await loadSave(page, s);

    await openHardware(page, 'hw-shop');
    await twoSwitch(page, 'hw-buy-pilot_harness');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('#status')).toContainText('Scrap 15');
    await openHardware(page, 'hw-hold');
    await twoSwitch(page, 'hw-hold-pilot_harness');
    await expect(page.locator(`[data-id="hw-equip-pilot_harness-${mara.id}"]`)).toContainText('No scrap spent');
    await twoSwitch(page, `hw-equip-pilot_harness-${mara.id}`);
    await expect(page.locator('.modal')).toHaveCount(0);
    await expect(page.locator('#status')).toContainText('Scrap 15');
    await openHardware(page, 'hw-fitted');
    await expect(page.locator(`[data-id="hw-unequip-${mara.id}"]`)).toContainText(`Take Pilot Harness from ${mara.name}`);

    await twoSwitch(page, '__back');
    await twoSwitch(page, '__back');
    await twoSwitch(page, 'dock-more');
    await twoSwitch(page, 'enc-crew');
    await expect(page.locator(`[data-id="cr-${mara.id}"]`)).toContainText('Gear: Pilot Harness');
    await expect(page.locator(`[data-id="cr-${ivo.id}"]`)).toContainText('Gear: Medical Satchel (not working');
    await expect(page.locator(`[data-id="cr-${ivo.id}"]`)).toContainText('morale is 1');
    expect(errors).toEqual([]);
  });
});
