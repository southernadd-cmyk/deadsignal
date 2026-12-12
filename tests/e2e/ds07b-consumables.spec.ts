/**
 * DS07b-4 consumables through the real UI with switch input only (automated key events,
 * not physical switches). Starting saves are built with the game engine.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { ENCOUNTERS } from '../../src/content/encounters';
import { seedSettings, twoSwitch } from './helpers';

async function loadSave(page: Page, s: GameState) {
  await seedSettings(page);
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds07b4-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds07b4-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
  if (await page.locator('[data-id=opening-skip]').count()) await twoSwitch(page, 'opening-skip');
}

test.describe('DS07b consumables, switch only', () => {
  test('bridge: a hull patch is used with a confirmation, free, and leaves the menu when gone', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const s = newGame({ seed: 13, difficulty: 'standard' });
    s.ship.hull = 25;
    s.equipment.cargo = { field_patch: 1 };
    await loadSave(page, s);
    await twoSwitch(page, 'br-items');
    await twoSwitch(page, 'it-field_patch');
    await expect(page.locator('.modal')).toContainText('Repairs 3 hull');
    await expect(page.locator('.modal')).toContainText('(1 → 0)');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('#status')).toContainText('Hull 28/30');
    await expect(page.locator('#status')).toContainText('Fuel 8');
    await expect(page.locator('[data-id=br-items]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('combat: a trauma pack is an order with an automatic operator, spent on commit', async ({ page }) => {
    const s = newGame({ seed: 13, difficulty: 'standard' });
    s.nodeId = 'narrows';
    s.visited.push('kestrel', 'tamsin', 'narrows');
    s.phase = 'encounter';
    s.encounter = { id: 'ambush_narrows', sceneId: ENCOUNTERS.ambush_narrows.start, rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    s.crew[1].hp = 3;
    s.equipment.cargo = { trauma_pack: 2 };
    await loadSave(page, s);
    await twoSwitch(page, 'ch-fight');
    await twoSwitch(page, 'c-ops');
    await twoSwitch(page, 'c-items');
    await twoSwitch(page, 'c-it-trauma_pack');
    const id = `o--kind-item-item-trauma-pack-crewId-${s.crew[0].id}-targetId-${s.crew[1].id}-`;
    await expect(page.locator(`[data-id="${id}"]`)).toContainText(`(by ${s.crew[0].name})`);
    await twoSwitch(page, id);
    await expect(page.locator('main')).toContainText(`${s.crew[1].name} healed 3 HP`);
    await twoSwitch(page, 'c-commit');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    await twoSwitch(page, 'c-ops');
    await expect(page.locator('[data-id=c-items]')).toContainText('Use an item (1)');
  });
});
