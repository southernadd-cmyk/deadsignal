/**
 * DS07c-2: the three-sector campaign through the real UI with switch input only (automated
 * key events, not physical switches).
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { startEncounter } from '../../src/engine/encounter';
import { Rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch, oneSwitch, heading } from './helpers';

async function loadSave(page: Page, s: GameState) {
  await seedSettings(page);
  await page.addInitScript((raw) => {
    if (!sessionStorage.getItem('ds07c-seeded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds07c-seeded', '1');
    }
  }, wrap(s));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
  if (await page.locator('[data-id=opening-skip]').count()) await twoSwitch(page, 'opening-skip');
}

test.describe('DS07c campaign, switch only', () => {
  test('one switch: launch a full campaign, resolve the arrival and see the sector map', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    // A slower scan leaves the automated presses a wide margin when tests run in parallel.
    await seedSettings(page, { inputMode: 'one', scanIntervalMs: 1200, firstDwellMs: 1200 });
    await page.goto('./');
    await oneSwitch(page, 'title-new');
    await oneSwitch(page, 'launch-mode');
    await oneSwitch(page, 'launch-m-campaign');
    await expect(page.locator('[data-id="launch-start"] .act-label')).toHaveText(/Full campaign/);
    await oneSwitch(page, 'launch-start');
    await oneSwitch(page, 'opening-skip');
    await expect(page.locator('h1#screen-title')).toHaveText('A Broadcast Without a Sender');
    await oneSwitch(page, 'ch-log');
    await oneSwitch(page, 'confirm-ok');
    await oneSwitch(page, 'enc-continue');
    await expect(page.locator('h1#screen-title')).toHaveText('Bridge');
    await expect(page.locator('.where')).toContainText('sector 1 of 3');
    await oneSwitch(page, 'br-nav');
    for (const destination of ['Salvage or repair', 'Emergency alert']) {
      const route = page.locator('.sys-table tr').filter({ hasText: destination });
      await expect(route).toContainText('Details unknown until arrival');
      await expect(route).toContainText('unknown reward');
    }
    expect(errors).toEqual([]);
  });

  test('two switches: cross into the next sector, then reach and confirm an ending variant', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    // A campaign standing at the Drift's exit, its exit scene resolved.
    const s = newGame({ seed: 33, difficulty: 'standard', mode: 'campaign' });
    s.nodeId = 'the_drift:exit';
    s.visited.push('the_drift:branch_a', 'the_drift:dock', 'the_drift:branch_c', 'the_drift:archive', 'the_drift:gate', 'the_drift:exit');
    s.stats.route.push('the_drift:branch_a', 'the_drift:dock', 'the_drift:branch_c', 'the_drift:archive', 'the_drift:gate', 'the_drift:exit');
    s.phase = 'bridge';
    startEncounter(s, [], 'c06_s1_exit', new Rng(1));
    s.encounter!.done = true;
    s.phase = 'bridge';
    s.clues = ['crew_manifest'];
    s.factionStanding.choir = 2;
    const fuel = s.inventory.fuel;
    await loadSave(page, s);

    await twoSwitch(page, 'br-next');
    await expect(page.locator('h1#screen-title')).toHaveText('The Empty Shift');
    await twoSwitch(page, 'ch-continue');
    await twoSwitch(page, 'confirm-ok');
    await twoSwitch(page, 'enc-continue');
    await expect(page.locator('.where')).toContainText('The Shattered Relay (sector 2 of 3)');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('deadsignal.save.expedition.current')!).state.inventory.fuel)).toBe(fuel);
    expect(errors).toEqual([]);
  });

  test('the finale shows the truth, the variant preview and a confirm step; the debrief names the variant', async ({ page }) => {
    const s = newGame({ seed: 34, difficulty: 'standard', mode: 'campaign' });
    s.sectorId = 'the_quiet_beyond';
    s.nodeId = 'the_quiet_beyond:exit';
    s.visited.push('the_quiet_beyond:exit');
    s.stats.route.push('the_quiet_beyond:exit');
    startEncounter(s, [], 'c06_final', new Rng(1));
    s.clues = ['crew_manifest'];
    s.factionStanding.choir = 2;
    await loadSave(page, s);

    await expect(page.locator('h1#screen-title')).toHaveText('The Last Decision');
    await expect(page.locator('main')).toContainText('maintenance request');
    await twoSwitch(page, 'ch-isolate');
    // Confirmation shows what this choice will give now.
    await expect(page.locator('[role="dialog"], .modal').first()).toContainText('Many Small Lights');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('.ending-title')).toHaveText('Many Small Lights');
    await expect(page.locator('main')).toContainText('Cost:');
    await expect(page.locator('main')).toContainText('Ending: isolate (Many Small Lights)');
    expect(await heading(page)).toMatch(/Debrief/);
  });
});
