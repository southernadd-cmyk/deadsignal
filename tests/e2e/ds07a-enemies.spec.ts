/**
 * DS07a enemies and tactical AI through the real UI with switch input only (automated
 * key events, not physical switches). The starting save is built with the game engine.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';

function atIceField(): GameState {
  const s = newGame({ seed: 31, difficulty: 'standard' });
  s.nodeId = 'ice';
  s.visited.push('ice');
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  return s;
}

async function loadSave(page: Page, s: GameState) {
  await seedSettings(page);
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds07a-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds07a-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
}

test.describe('DS07a enemies, switch only', () => {
  test('optional Glass Wasp fight: doctrine, counterplay and inspect are reachable; forecasts are labelled', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await loadSave(page, atIceField());
    await expect(page.locator('[data-id=ch-wasp]')).toContainText('Glass wasp');
    await twoSwitch(page, 'ch-wasp');
    await expect(page.locator('h1')).toHaveText('Combat — round 1');
    await expect(page.locator('main')).toContainText('Glass Wasp scout');

    // Doctrine, moves and counterplay are visible text, not hidden behind a disclosure.
    const doctrine = page.locator('.doctrine');
    await expect(doctrine).toBeVisible();
    await expect(doctrine).toContainText('Counterplay:');
    await expect(doctrine).toContainText('Strip shields');
    await expect(page.locator('main')).toContainText('Flees at hull 4 or less');

    // Inspect is a scannable action and announces the same information.
    await twoSwitch(page, 'c-plan');
    await twoSwitch(page, 'c-inspect');
    await expect(page.locator('#live')).toContainText('Counterplay');
    await twoSwitch(page, '__back');

    // A scan reveals future intents; an adaptive enemy's are marked as forecasts.
    await twoSwitch(page, 'c-tactics');
    await twoSwitch(page, 'o--kind-scan-');
    await twoSwitch(page, 'c-attack');
    await twoSwitch(page, 'c-fire');
    await twoSwitch(page, 'o--kind-fire-target-hull-');
    await twoSwitch(page, 'c-commit');
    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    await expect(page.locator('main')).toContainText('(forecast, may change)');
    expect(errors).toEqual([]);
  });
});
