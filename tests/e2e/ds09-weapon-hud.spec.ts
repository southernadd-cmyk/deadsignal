/** DS09-6: authored combat HUD across target viewport widths, switch-driven. */
import { expect, test, type Page } from '@playwright/test';
import { newGame, resolve } from '../../src/engine/game';
import type { GameAction, GameState } from '../../src/engine/types';
import { wrap } from '../../src/storage/save';
import { seedSettings, twoSwitch } from './helpers';

function battle(): GameState {
  let s = newGame({ seed: 42, difficulty: 'standard' });
  const actions: GameAction[] = [
    { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' },
    { type: 'JUMP', to: 'tamsin' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' },
    { type: 'JUMP', to: 'narrows' }, { type: 'CHOOSE', choiceId: 'fight' },
  ];
  for (const a of actions) {
    const res = resolve(s, a);
    if (res.error) throw Error(res.error);
    s = res.state;
  }
  if (!s.combat) throw Error('Battle did not start');
  s.combat.queued = [{ kind: 'fire', target: 'weapons' }, { kind: 'brace' }];
  return s;
}
async function openBattle(page: Page, patch: Record<string, unknown> = {}) {
  await seedSettings(page, { graphicsEnabled: true, ...patch });
  await page.addInitScript(raw => {
    if (!sessionStorage.getItem('ds09-6-loaded')) {
      localStorage.setItem('deadsignal.save.expedition.current', raw);
      sessionStorage.setItem('ds09-6-loaded', '1');
    }
  }, wrap(battle()));
  await page.goto('./');
  await twoSwitch(page, 'title-continue');
}

for (const viewport of [{ width: 1366, height: 768 }, { width: 360, height: 740 }]) {
  test(`DS09-6 HUD: ${viewport.width}px viewport, no clipped status or extra switch actions`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await openBattle(page, { textSize: viewport.width === 360 ? 26 : 18 });
    await expect(page.locator('#combat-hud')).toBeHidden();
    await expect(page.locator('[data-id="c-commit"]')).toBeVisible();
    await twoSwitch(page, 'c-commit');
    await expect(page.locator('h1')).toHaveText('Combat — round 2');
    // Enlarged 26px text gives controls a full screen. The 3D replay
    // remains reachable by the same two switches through the reader.
    if(viewport.width===360){
      await expect(page.locator('#combat-hud')).toBeHidden();
      await twoSwitch(page,'__reader-open');
      await twoSwitch(page,'__reader-scene');
    }
    await expect(page.locator('#combat-hud')).toBeVisible();
    await expect(page.locator('#combat-player-value')).toContainText('H');
    await expect(page.locator('#combat-enemy-value')).toContainText('S');
    await expect(page.locator('#combat-player-hull')).toHaveAttribute('style', /width/);
    // On a compact fixed screen, the dedicated reader shows visual telemetry.
    // Normal gameplay actions correctly return when the reader is closed.
    const box = await page.locator('#combat-hud').boundingBox();
    const scene = await page.locator('#scene-zone').boundingBox();
    expect(box).not.toBeNull();
    expect(scene).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(scene!.x - 2);
    expect(box!.x + box!.width).toBeLessThanOrEqual(scene!.x + scene!.width + 2);
    expect(box!.y).toBeGreaterThanOrEqual(scene!.y - 2);
    expect(box!.y + box!.height).toBeLessThanOrEqual(scene!.y + scene!.height + 2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
    await test.info().attach(`combat-${viewport.width}`, {body: await page.screenshot(), contentType:'image/png'});
    if(viewport.width===360) await twoSwitch(page,'__reader-close');
    await expect(page.locator('[data-id="c-commit"]')).toBeVisible();

    // Skip remains a scanned command under the existing Plan submenu.
    const before = await page.evaluate(() => localStorage.getItem('deadsignal.save.expedition.current'));
    await twoSwitch(page, 'c-plan');
    await twoSwitch(page, 'c-replay');
    await expect(page.locator('#combat-hud')).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('deadsignal.save.expedition.current'))).toBe(before);
  });
}

test('DS09-6 graphics-off leaves original art, text and switch controls', async ({ page }) => {
  await openBattle(page, { graphicsEnabled:false });
  await twoSwitch(page, 'c-commit');
  await expect(page.locator('#scene-zone')).toBeHidden();
  await expect(page.locator('#combat-hud')).toBeHidden();
  await expect(page.locator('h1')).toHaveText('Combat — round 2');
});
