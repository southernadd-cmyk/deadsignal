/** The endings and clues record: opening it, reading it, and what the debrief says is new. */
import { expect, test, type Page } from '@playwright/test';
import { startEncounter } from '../../src/engine/encounter';
import { newGame, resolve } from '../../src/engine/game';
import { Rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { oneSwitch, seedSettings, twoSwitch } from './helpers';

const KEY = 'deadsignal.save.expedition.current', RECORD = 'deadsignal.record.v1';
const h1 = (page: Page) => page.locator('h1#screen-title');
const main = (page: Page) => page.locator('#screen-body');
const FOUND = JSON.stringify({ version: 1, endings: { 'campaign:destroy': 'x', 'campaign:isolate_solitary': 'x', 'short:restore': 'x' }, clues: { 'campaign:relay_log': 'x', 'short:echo_map': 'x' } });

/** At the finale, one choice from the end, holding one clue. */
function atFinale(): GameState {
  const s = newGame({ seed: 4, difficulty: 'standard', mode: 'campaign' });
  s.narrative.push('opening', 'departure');
  s.clues.push('echo_map');
  s.sectorId = 'the_quiet_beyond';
  s.nodeId = 'the_quiet_beyond:exit';
  s.visited.push(s.nodeId);
  s.stats.route.push(s.nodeId);
  startEncounter(s, [], 'c06_final', new Rng(1));
  return s;
}
const ended = () => resolve(atFinale(), { type: 'CHOOSE', choiceId: 'destroy' }).state;

async function open(page: Page, store: Record<string, string>, settings: Record<string, unknown> = {}) {
  await seedSettings(page, { speechEnabled: false, musicVolume: 0, ...settings });
  await page.addInitScript((all) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v);
  }, store);
  await page.goto('./');
}

test('an empty record opens, names nothing it should not, and leads back', async ({ page }) => {
  await open(page, {});
  await twoSwitch(page, 'title-record');
  await expect(h1(page)).toHaveText('Endings and clues');
  await expect(main(page)).toContainText('Endings found: 0 of 8. Clues found: 0 of 4.');
  await expect(main(page).locator('.record-unknown')).toHaveCount(12);
  await expect(main(page)).not.toContainText(/restore|isolate|destroy|Many Small Lights/i);
  await twoSwitch(page, 'record-credits');
  await expect(h1(page)).toHaveText('Credits');
  await twoSwitch(page, 'credits-back');
  await twoSwitch(page, 'title-record');
  await twoSwitch(page, 'record-back');
  await expect(h1(page)).toHaveText('DEAD SIGNAL');
});

test('found endings and clues can be read again, one switch', async ({ page }) => {
  await open(page, { [RECORD]: FOUND }, { inputMode: 'one' });
  await oneSwitch(page, 'title-record');
  await expect(main(page)).toContainText('Endings found: 3 of 8. Clues found: 2 of 4.');
  await oneSwitch(page, 'record-endings');
  await expect(h1(page)).toHaveText('The Long Silence');
  await oneSwitch(page, 'record-next');
  await expect(h1(page)).toHaveText('The Last Transmission');
  await expect(main(page)).toContainText('What follows:');
  await oneSwitch(page, 'record-list');
  await oneSwitch(page, 'record-clues');
  await expect(h1(page)).toHaveText('Relay log');
});

test('a real ending is marked new, survives a reload and a new run', async ({ page }) => {
  await open(page, { [KEY]: wrap(atFinale()) });
  await twoSwitch(page, 'title-continue');
  await twoSwitch(page, 'ch-destroy');
  await twoSwitch(page, 'confirm-ok');
  const news = page.locator('.record-news');
  await expect(news).toHaveText('New to your record: this ending; clue Echo map.');
  await page.reload();
  await twoSwitch(page, 'title-continue');
  await expect(news).toHaveText('New to your record: this ending; clue Echo map.');
  await twoSwitch(page, 'db-title');
  await twoSwitch(page, 'title-record');
  await expect(main(page)).toContainText('Endings found: 1 of 8. Clues found: 1 of 4.');
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
});

test('an older save on its debrief joins the record; a known ending is not new', async ({ page }) => {
  await open(page, { [KEY]: wrap(ended()), [RECORD]: FOUND });
  await twoSwitch(page, 'title-record');
  await expect(main(page)).toContainText('Endings found: 3 of 8. Clues found: 2 of 4.');
  await twoSwitch(page, 'record-back');
  await twoSwitch(page, 'title-continue');
  await expect(h1(page)).toHaveText('Debrief: expedition complete');
  await expect(page.locator('.record-news')).toHaveCount(0);
});

test('a damaged record never stops a run', async ({ page }) => {
  await open(page, { [KEY]: wrap(atFinale()), [RECORD]: '{broken' });
  await twoSwitch(page, 'title-record');
  await expect(main(page)).toContainText('Endings found: 0 of 8. Clues found: 1 of 4.');
  await twoSwitch(page, 'record-back');
  await twoSwitch(page, 'title-continue');
  await expect(page.locator('[data-id="ch-destroy"]')).toBeVisible();
});

for (const v of [
  { width: 1358, height: 713, textSize: 18, highContrast: false },
  { width: 1024, height: 768, textSize: 26, highContrast: true },
  { width: 360, height: 669, textSize: 26, highContrast: false },
  { width: 732, height: 312, textSize: 18, highContrast: false },
]) {
  test(`the record fits ${v.width}x${v.height}, text ${v.textSize}`, async ({ page }) => {
    await page.setViewportSize({ width: v.width, height: v.height });
    await open(page, { [RECORD]: FOUND }, { textSize: v.textSize, highContrast: v.highContrast });
    const fits = () => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1
      && [...document.querySelectorAll('#menu .act, #scanbar .act')].every((e) => {
        const b = e.getBoundingClientRect(), t = e.querySelector('.act-label')!.getBoundingClientRect();
        return b.height >= 48 && b.top >= -1 && b.bottom <= innerHeight + 1 && b.left >= -1 && b.right <= innerWidth + 1 && t.top >= b.top - 1 && t.bottom <= b.bottom + 1;
      }));
    expect(await fits()).toBe(true);
    await twoSwitch(page, 'title-record');
    expect(await fits()).toBe(true);
    await twoSwitch(page, 'record-endings');
    expect(await fits()).toBe(true);
    // Whatever the panel cannot show, the reading pages do.
    await twoSwitch(page, '__reader-open');
    let all = '';
    const total = Number(await main(page).getAttribute('data-total-pages'));
    for (let i = 0; i < total; i++) {
      all += ' ' + await page.locator('.reader-sheet').innerText();
      if (i < total - 1) await twoSwitch(page, '__reader-next');
    }
    expect(all.replace(/\s+/g, ' ')).toContain('What follows:');
    await twoSwitch(page, '__reader-close');
    await expect(h1(page)).toHaveText('The Long Silence');
  });
}
