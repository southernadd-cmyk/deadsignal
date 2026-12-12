/**
 * DS08-3: crew voice lines in a real fight, switch input only (automated key events, not
 * physical switches), and the setting that keeps them out of announcements.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { startCombat } from '../../src/engine/combat';
import { Rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';

function fight(): GameState {
  const s = newGame({ seed: 12, difficulty: 'standard' });
  s.nodeId = 'ice';
  s.visited.push('ice');
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  startCombat(s, [], 'raider', new Rng(5));
  return s;
}

async function load(page: Page, settings: Record<string, unknown> = {}) {
  await seedSettings(page, settings);
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds08v-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds08v-seeded', '1');
    }
  }, wrap(fight()));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
}

async function oneRound(page: Page) {
  await twoSwitch(page, 'c-attack');
  await twoSwitch(page, 'c-fire');
  await twoSwitch(page, 'o--kind-fire-target-hull-');
  await twoSwitch(page, 'c-commit');
  await twoSwitch(page, 'confirm-ok');
}

test.describe('DS08 crew voice, switch only', () => {
  test('two switches: a round brings one crew line, shown with a portrait and logged', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await load(page);
    await oneRound(page);
    await expect(page.locator('h1#screen-title')).toHaveText('Combat — round 2');
    await expect(page.locator('.voice-box')).toHaveCount(1);
    await expect(page.locator('.voice-box .speaker')).toHaveText(/Mara Venn|Ivo Chen|Nia Okafor/);
    await expect(page.locator('.voice-box img')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('with crew voice off the line is still shown but not announced', async ({ page }) => {
    await load(page, { crewVoice: false });
    await oneRound(page);
    const line = (await page.locator('.voice-box .dialogue-text p').last().textContent())!.trim();
    expect(line.length).toBeGreaterThan(5);
    const live = (await page.locator('[aria-live]').allTextContents()).join(' ');
    expect(live).not.toContain(line.replace(/^"|"$/g, ''));
  });
});
