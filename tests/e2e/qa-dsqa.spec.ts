/**
 * QA report regressions that need the real UI: DSQA03 (save failure on quit), DSQA08
 * (damaged save export) and DSQA09 (one-switch-only campaign victory).
 * All input is automated key events; this is not physical switch testing.
 */
import { expect, test, type Page } from '@playwright/test';
import { newGame } from '../../src/engine/game';
import { wrap } from '../../src/storage/save';
import { focusedId, seedSettings, twoSwitch } from './helpers';

const h1 = (page: Page) => page.locator('h1');
const status = (page: Page) => page.locator('#status');

/** Make writes to save slots fail while window.__failSaves is true. */
async function installSaveFailureSwitch(page: Page) {
  await page.addInitScript(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if ((window as unknown as { __failSaves?: boolean }).__failSaves && k.startsWith('deadsignal.save')) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      return orig.call(this, k, v);
    };
  });
}

test.describe('DSQA03 save and return to title never silently discards a run', () => {
  test('a failed save keeps the session; retry succeeds once storage works again', async ({ page }) => {
    await seedSettings(page);
    await installSaveFailureSwitch(page);
    await page.goto('./');
    await twoSwitch(page, 'title-new');
    await twoSwitch(page, 'launch-mode');
    await twoSwitch(page, 'launch-m-slice');
    await twoSwitch(page, 'launch-start');
    await twoSwitch(page, 'opening-skip');
    await twoSwitch(page, 'br-nav');
    await twoSwitch(page, 'nav-kestrel');
    await twoSwitch(page, 'confirm-ok');
    await expect(h1(page)).toHaveText('Wreck of the Kestrel');
    await page.evaluate(() => ((window as unknown as { __failSaves: boolean }).__failSaves = true));
    await twoSwitch(page, 'ch-sweep');
    await twoSwitch(page, 'enc-more');
    await twoSwitch(page, 'enc-pause');
    await expect(page.locator('main')).toContainText('the last save failed');
    await twoSwitch(page, 'pa-quit');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Could not save');
    expect(await focusedId(page)).toBe('sf-cancel');
    // Retry while storage still fails: the dialog comes back, nothing is lost.
    await twoSwitch(page, 'sf-retry');
    await expect(dialog).toContainText('Could not save');
    // Cancel keeps playing.
    await twoSwitch(page, 'sf-cancel');
    await expect(dialog).toHaveCount(0);
    await expect(h1(page)).not.toHaveText('DEAD SIGNAL');

    // Storage recovers: Save and return now writes the latest state.
    await page.evaluate(() => ((window as unknown as { __failSaves: boolean }).__failSaves = false));
    await twoSwitch(page, 'pa-quit');
    await expect(h1(page)).toHaveText('DEAD SIGNAL');
    await twoSwitch(page, 'title-continue');
    await expect(h1(page)).toHaveText('Wreck of the Kestrel');
    await expect(page.locator('.result')).toContainText('Salvage');
  });

  test('leaving without saving needs a confirmation that starts on Cancel', async ({ page }) => {
    await seedSettings(page);
    await installSaveFailureSwitch(page);
    await page.goto('./');
    await twoSwitch(page, 'title-new');
    await twoSwitch(page, 'launch-mode');
    await twoSwitch(page, 'launch-m-slice');
    await twoSwitch(page, 'launch-start');
    await twoSwitch(page, 'opening-skip');
    await page.evaluate(() => ((window as unknown as { __failSaves: boolean }).__failSaves = true));
    await twoSwitch(page, 'br-pause');
    await twoSwitch(page, 'pa-quit');
    await twoSwitch(page, 'sf-leave');
    await expect(page.getByRole('dialog').last()).toContainText('Leave without saving?');
    expect(await focusedId(page)).toBe('confirm-cancel');
    await twoSwitch(page, 'confirm-ok');
    await expect(h1(page)).toHaveText('DEAD SIGNAL');
  });
});

test.describe('DSQA08 damaged save recovery keeps the whole save', () => {
  test('show and export give the complete damaged save, by switch', async ({ page }) => {
    const raw = `{"format":"deadsignal-save","schemaVersion":1,"state":{"broken":"${'x'.repeat(30_000)}"}}`;
    await seedSettings(page);
    await page.addInitScript((r) => {
      if (!sessionStorage.getItem('qa08')) {
        localStorage.setItem('deadsignal.save.expedition.current', r);
        sessionStorage.setItem('qa08', '1');
      }
    }, raw);
    await page.goto('./');
    await twoSwitch(page, 'title-continue');
    await expect(h1(page)).toHaveText('Save problem');

    await twoSwitch(page, 'rec-show');
    await expect(page.locator('textarea.rawsave')).toHaveValue(raw);
    await twoSwitch(page, 'raw-ok');

    const download = page.waitForEvent('download');
    await twoSwitch(page, 'rec-export');
    const file = await download;
    const path = await file.path();
    const fs = await import('node:fs');
    expect(fs.readFileSync(path, 'utf8')).toBe(raw);
    // The damaged save is still there, untouched.
    expect(await page.evaluate(() => localStorage.getItem('deadsignal.save.expedition.current'))).toBe(raw);
  });
});

// ---------------------------------------------------------------- DSQA09

/**
 * One switch, deterministically: the page runs on Playwright's fake clock, and time is
 * advanced one scan step at a time. The switch (Space) is pressed only while `id` is
 * highlighted, so there is no race between seeing the highlight and pressing. No other
 * key is ever pressed.
 */
const SCAN_MS = 400;
const pausedPages = new WeakSet<Page>();
async function one(page: Page, id: string) {
  if (!pausedPages.has(page)) {
    // install() lets time flow on its own; pause it so only the test moves the scan.
    await page.clock.pauseAt(Date.now() + 2_000);
    pausedPages.add(page);
  }
  for (let i = 0; i < 300; i++) {
    if ((await focusedId(page)) === id) {
      await page.keyboard.press('Space');
      await page.clock.runFor(60);
      return;
    }
    await page.clock.runFor(SCAN_MS);
  }
  throw new Error(`Scanning never reached ${id}. Scannable: ${(await scannableIds(page)).join(', ')}`);
}

/** Start a one-switch page on the fake clock. */
async function oneSwitchPage(page: Page) {
  await seedSettings(page, { inputMode: 'one', scanIntervalMs: SCAN_MS, firstDwellMs: SCAN_MS, debounceMs: 0 });
  await page.clock.install();
}

const enabled = (page: Page, id: string) =>
  page.evaluate((i) => {
    const el = document.querySelector(`[data-id="${i}"]`);
    return !!el && el.getAttribute('aria-disabled') !== 'true';
  }, id);

const scannableIds = (page: Page) =>
  page.evaluate(() => Array.from(document.querySelectorAll('[data-scan]')).map((e) => (e as HTMLElement).dataset.id!));

/** Leave any open menu groups (one Back per level) until the screen's top level shows. */
async function toTopLevel(page: Page) {
  for (let i = 0; i < 5 && (await scannableIds(page)).includes('__back'); i++) await one(page, '__back');
}

async function oneJump(page: Page, to: string) {
  await one(page, 'br-nav');
  await one(page, `nav-${to}`);
  await expect(page.getByRole('dialog')).toBeVisible();
  await one(page, 'confirm-ok');
}

/** Outside combat: put out fires and seal breaches from the Ship screen. */
async function clearHazards(page: Page, from: 'bridge' | 'encounter') {
  if (!/Fire in|breach/i.test((await status(page).textContent()) ?? '')) return;
  if (from === 'bridge') await one(page, 'br-ship');
  else {
    await one(page, 'enc-more');
    await one(page, 'enc-ship');
  }
  while (/Fire in|breach/i.test((await status(page).textContent()) ?? '')) {
    await one(page, 'ship-hazard');
    const hz = (await scannableIds(page)).find((id) => id.startsWith('hz-'))!;
    await one(page, hz);
    await toTopLevel(page);
  }
  await one(page, 'back-main');
}

test.describe('DSQA09 one switch only: complete campaign victory', () => {
  test('one switch: combat, fire control, repairs, trading, save and resume, ending', async ({ page }) => {
    test.setTimeout(10 * 60_000);
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await oneSwitchPage(page);
    await page.goto('./');
    await expect(page.locator('#mode-indicator, .mode, body')).toContainText(/One switch/i);

    await one(page, 'title-new');
    await one(page, 'launch-mode');
    await one(page, 'launch-m-slice');
    await one(page, 'launch-start');
    await one(page, 'opening-skip');
    await expect(h1(page)).toHaveText('Bridge');

    // Kestrel: salvage, then the relay log (needed for the Restore ending).
    await oneJump(page, 'kestrel');
    await expect(h1(page)).toHaveText('Wreck of the Kestrel');
    await one(page, 'ch-sweep');
    await one(page, 'ch-pull');
    await expect(page.locator('.result')).toContainText('Relay log');
    await clearHazards(page, 'encounter');
    await one(page, 'enc-continue');

    // Tamsin: rescue.
    await oneJump(page, 'tamsin');
    await one(page, 'ch-rescue');
    await one(page, 'enc-continue');

    // Lower shield power before the fight so the raider's shots land: this run will need repairs.
    await one(page, 'br-ship');
    await one(page, 'ship-power');
    await one(page, 'pw-shields');
    await one(page, 'pw-shields-0');
    await toTopLevel(page);
    await one(page, 'back-main');

    // The Narrows: fight to the end with one switch.
    await oneJump(page, 'narrows');
    await one(page, 'ch-fight');
    for (let round = 0; round < 15 && (await h1(page).textContent())?.startsWith('Combat'); round++) {
      let queued = 0;
      if (await enabled(page, 'c-attack')) {
        await one(page, 'c-attack');
        await one(page, 'c-fire');
        await one(page, 'o--kind-fire-target-hull-');
        queued++;
      }
      if (/Fire in|breach/i.test((await status(page).textContent()) ?? '')) {
        await one(page, 'c-ops');
        await one(page, 'c-hazard');
        const hzGroup = (await scannableIds(page)).find((id) => id.startsWith('c-hz-'))!;
        await one(page, hzGroup);
        const order = (await scannableIds(page)).find((id) => id.startsWith('o--kind-control'))!;
        await one(page, order);
      } else {
        // Scan rather than brace: the raider's shots land, so the run needs repairs later.
        await one(page, 'c-tactics');
        await one(page, 'o--kind-scan-');
      }
      queued++;
      await one(page, 'c-commit');
      if (queued < 2 && (await page.getByRole('dialog').count())) await one(page, 'confirm-ok');
    }
    await expect(h1(page)).not.toHaveText(/Combat/);
    await expect(page.locator('.result')).toBeVisible();
    await one(page, 'enc-continue');
    await clearHazards(page, 'bridge');

    // Save and return to the title, then resume.
    await one(page, 'br-pause');
    await one(page, 'pa-quit');
    await expect(h1(page)).toHaveText('DEAD SIGNAL');
    await one(page, 'title-continue');
    await expect(h1(page)).toHaveText('Bridge');

    // Lantern Yard: trade and repair.
    await oneJump(page, 'lantern');
    await expect(h1(page)).toHaveText('Lantern Yard dock');
    const fuelBefore = Number(((await status(page).textContent()) ?? '').match(/Fuel (\d+)/)![1]);
    await one(page, 'dock-buy');
    await one(page, 'buy-fuel-1');
    await one(page, 'confirm-ok');
    await expect(status(page)).toContainText(`Fuel ${fuelBefore + 1}`);
    await toTopLevel(page);
    if (await enabled(page, 'dock-hull')) {
      await one(page, 'dock-hull');
      if (await enabled(page, 'buy-hull-1')) {
        await one(page, 'buy-hull-1');
        await one(page, 'confirm-ok');
      }
      await toTopLevel(page);
    }
    await one(page, 'dock-more');
    await one(page, 'enc-ship');
    const damaged = (await page.locator('.sys-table').textContent()) ?? '';
    expect(damaged, 'the fight should have damaged a system').toMatch(/damaged|DESTROYED/);
    await one(page, 'ship-repair');
    const rp = (await scannableIds(page)).find((id) => id.startsWith('rp-'))!;
    await one(page, rp);
    await expect(page.locator('.sys-table')).not.toHaveText(damaged);
    await toTopLevel(page);
    await one(page, 'ship-power');
    await one(page, 'pw-shields');
    if (await enabled(page, 'pw-shields-1')) await one(page, 'pw-shields-1');
    await toTopLevel(page);
    await one(page, 'back-main');
    await one(page, 'dock-leave');

    // Kappa-7: the ending.
    await oneJump(page, 'kappa');
    await expect(h1(page)).toHaveText('Relay Kappa-7');
    await one(page, 'ch-listen');
    await one(page, 'ch-restore');
    await expect(h1(page)).toHaveText('Debrief: expedition complete');
    await expect(page.locator('.ending-title')).toHaveText('The network answers');
    await one(page, 'db-title');
    await expect(h1(page)).toHaveText('DEAD SIGNAL');
    expect(errors).toEqual([]);
  });

  for (const missing of [1, 3, 5, 8]) {
    test(`one switch can always scan to Back in the hull menu (${missing} hull missing)`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      const s = newGame({ seed: 5, difficulty: 'standard' });
      s.nodeId = 'lantern';
      s.visited.push('lantern');
      s.phase = 'encounter';
      s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
      s.ship.hull = s.ship.hullMax - missing;
      s.inventory.scrap = 20;
      await oneSwitchPage(page);
      await page.addInitScript((raw) => {
        if (!sessionStorage.getItem('hull')) {
          localStorage.setItem('deadsignal.save.expedition.current', raw);
          sessionStorage.setItem('hull', '1');
        }
      }, wrap(s));
      await page.goto('./');
      await one(page, 'title-continue');
      await one(page, 'dock-hull');
      const ids = await scannableIds(page);
      expect(new Set(ids).size).toBe(ids.length);
      await one(page, '__back');
      await expect(page.locator('[data-id=dock-hull]')).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});
