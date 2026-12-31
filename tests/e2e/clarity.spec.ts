/** Clarity batch: readable labels, visible fight details, fuel warnings and fewer presses. */
import { expect, test, type Page } from '@playwright/test';
import { startCombat } from '../../src/engine/combat';
import { startEncounter } from '../../src/engine/encounter';
import { newGame } from '../../src/engine/game';
import { Rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { unwrap, wrap } from '../../src/storage/save';
import { focusedId, seedSettings, twoSwitch } from './helpers';

const KEY = 'deadsignal.save.expedition.current';
const h1 = (page: Page) => page.locator('h1#screen-title');

function campaign(node: string): GameState {
  const s = newGame({ seed: 4, difficulty: 'standard', mode: 'campaign' });
  s.narrative.push('opening', 'departure');
  s.nodeId = `${s.sectorId}:${node}`;
  s.visited.push(s.nodeId);
  s.stats.jumps = 3;
  s.turn = 3;
  return s;
}
function dock(fuel: number, scrap: number): GameState {
  const s = campaign('dock');
  startEncounter(s, [], 'campaign_dock', new Rng(1));
  s.inventory.fuel = fuel;
  s.inventory.scrap = scrap;
  return s;
}
function fight(): GameState {
  const s = campaign('gate');
  startEncounter(s, [], 'c06_s1_gate', new Rng(3));
  startCombat(s, [], 'drift_warden', new Rng(3));
  return s;
}
function adrift(): GameState {
  const s = campaign('branch_c');
  s.phase = 'bridge';
  s.encounter = null;
  s.inventory.fuel = 0;
  return s;
}
async function open(page: Page, s: GameState, settings: Record<string, unknown> = {}) {
  await seedSettings(page, { speechEnabled: false, musicVolume: 0, ...settings });
  await page.addInitScript(({ k, raw }) => { if (!localStorage.getItem(k)) localStorage.setItem(k, raw); }, { k: KEY, raw: wrap(s) });
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
}
const saved = async (page: Page) => unwrap((await page.evaluate((k) => localStorage.getItem(k), KEY))!).state!;

/** Contrast of every small label against the first solid background behind it. */
const labelContrast = (page: Page) => page.evaluate(() => {
  const rgba = (c: string) => { const n = (c.match(/[\d.]+/g) ?? []).map(Number); return n.length > 3 ? n : [...n, 1]; };
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  return [...document.querySelectorAll<HTMLElement>('.tag,.h-small,.hint-tag,.combat-essentials,.combat-essentials strong,.dock-fuel,.dock-short,.navigation-warning,.bridge-alert-summary')].flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || !el.textContent?.trim()) return [];
    let bg = [5, 12, 18, 1];
    for (let p: HTMLElement | null = el; p; p = p.parentElement) { const c = rgba(getComputedStyle(p).backgroundColor); if (c[3] > 0.85) { bg = c; break; } }
    const a = lum(rgba(getComputedStyle(el).color)), b = lum(bg);
    return [{ text: el.textContent.trim().slice(0, 40), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) }];
  });
});

for (const highContrast of [false, true]) {
  test(`every small label is readable${highContrast ? ' in high contrast' : ''}`, async ({ page }) => {
    const check = async (min: number) => {
      const found = await labelContrast(page);
      expect(found.length).toBeGreaterThanOrEqual(min);
      for (const x of found) expect(x.ratio, x.text).toBeGreaterThanOrEqual(4.5);
    };
    await open(page, fight(), { highContrast });
    await check(3);
    await page.evaluate(({ k, raw }) => localStorage.setItem(k, raw), { k: KEY, raw: wrap(adrift()) });
    await page.reload();
    await twoSwitch(page, 'title-continue');
    await check(2);
    await twoSwitch(page, 'br-nav');
    await expect(h1(page)).toHaveText('Navigation');
    await check(2);
  });
}

for (const v of [
  { width: 1366, height: 768, textSize: 18 }, { width: 1366, height: 709, textSize: 26 },
  { width: 1024, height: 768, textSize: 18 }, { width: 390, height: 773, textSize: 18 },
  { width: 360, height: 669, textSize: 26 }, { width: 732, height: 312, textSize: 18 },
]) {
  test(`fight details stay on screen at ${v.width}x${v.height}, text ${v.textSize}`, async ({ page }) => {
    await page.setViewportSize({ width: v.width, height: v.height });
    await open(page, fight(), { textSize: v.textSize });
    const line = page.locator('.combat-essentials');
    await expect(line).toContainText(/Enemy: .+, \d+ damage at \w+/);
    await expect(line).toContainText(/If you commit: your hull \d+ → \d+, enemy hull \d+ → \d+/);
    const hidden = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('.combat-essentials')!;
      const out: string[] = [];
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight + 1 || el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) out.push('line');
      const menu = document.querySelector('#menu')!.getBoundingClientRect();
      if (r.bottom > menu.top + 1) out.push('line over menu');
      for (const b of document.querySelectorAll('#menu .act,#scanbar .act')) { const q = b.getBoundingClientRect(); if (q.top < -1 || q.bottom > innerHeight + 1) out.push(b.textContent!.trim()); }
      return out;
    });
    expect(hidden).toEqual([]);
  });
}

test('the dock shows the fuel plan, sells it in one purchase and warns before leaving short', async ({ page }) => {
  await open(page, dock(0, 40));
  await expect(page.locator('.dock-fuel')).toContainText(/Aboard: 0 fuel.*Plan needs \d+ fuel: \d+ short/);
  await twoSwitch(page, 'dock-leave');
  await expect(page.getByRole('dialog')).toContainText('not enough for any jump');
  await twoSwitch(page, 'confirm-cancel');
  await expect(h1(page)).toContainText(/dock|yard|station/i);
  await twoSwitch(page, 'dock-buy');
  await twoSwitch(page, 'buy-fuel-plan');
  await twoSwitch(page, 'confirm-ok');
  await expect(page.locator('.dock-fuel')).toContainText('enough');
  await expect(page.locator('[data-id="buy-fuel-plan"]')).toHaveCount(0);
  await twoSwitch(page, '__back');
  await twoSwitch(page, 'dock-leave');
  await expect(h1(page)).toHaveText('Bridge');
});

test('leaving a dock with no fuel puts the dock first on the bridge', async ({ page }) => {
  await open(page, dock(0, 40));
  await twoSwitch(page, 'dock-leave');
  await twoSwitch(page, 'confirm-ok');
  await expect(page.locator('#menu .act').first()).toHaveAttribute('data-id', 'br-dock');
  await expect(page.locator('.bridge-alert-summary')).toContainText('Not enough fuel for any jump');
  await expect(page.locator('#screen-body')).not.toContainText('tanks topped');
});

test('out of fuel, the tow is the first choice on the bridge and in navigation', async ({ page }) => {
  await open(page, adrift());
  await expect(page.locator('#menu .act').first()).toHaveAttribute('data-id', 'br-tow');
  await twoSwitch(page, 'br-nav');
  await expect(page.locator('#menu .act').first()).toHaveAttribute('data-id', 'nav-tow');
  await expect(page.locator('.navigation-warning')).toBeVisible();
  await twoSwitch(page, 'nav-tow');
  await twoSwitch(page, 'confirm-ok');
  await expect(page.locator('[data-id="nav-tow"]')).toHaveCount(0);
  expect((await saved(page)).towUsed).toBe(true);
});

test('repeat last orders: two presses replay a round, and skipping a turn is still possible', async ({ page }) => {
  await open(page, fight());
  await twoSwitch(page, 'c-attack');
  await twoSwitch(page, 'o--kind-fire-target-hull-');
  await twoSwitch(page, 'c-defend');
  await twoSwitch(page, 'o--kind-brace-');
  const orders = (await saved(page)).combat!.queued;
  expect(orders).toHaveLength(2);
  expect(await focusedId(page)).toBe('c-commit');
  await page.keyboard.press('Enter');
  await expect(h1(page)).toHaveText('Combat — round 2');
  await expect.poll(() => focusedId(page)).toBe('c-repeat');
  await expect(page.locator('#menu .act')).toHaveCount(6);
  await page.keyboard.press('Enter');
  await expect.poll(() => focusedId(page)).toBe('c-commit');
  expect((await saved(page)).combat!.queued).toEqual(orders);
  // Undo still works on repeated orders, and an empty round can still be committed.
  await twoSwitch(page, 'c-plan');
  await twoSwitch(page, 'c-clear');
  await twoSwitch(page, 'c-commit');
  await twoSwitch(page, 'confirm-ok');
  await expect(h1(page)).toHaveText('Combat — round 3');
});

test('the opening keeps Continue highlighted from page to page', async ({ page }) => {
  await seedSettings(page, { speechEnabled: false });
  await page.goto('./');
  await twoSwitch(page, 'title-new');
  await twoSwitch(page, 'launch-start');
  await expect(h1(page)).toHaveText('Opening transmission');
  await twoSwitch(page, 'opening-next');
  for (let i = 3; i <= 5; i++) {
    expect(await focusedId(page)).toBe('opening-next');
    await page.keyboard.press('Enter');
    await expect(page.locator('.opening-progress')).toContainText(`Transmission ${i} of`);
  }
});
