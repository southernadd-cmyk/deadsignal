/** Keyboard-emulated switches, not a claim of physical-switch hardware testing. */
import { test, expect } from '@playwright/test';
import { seedSettings, twoSwitch, oneSwitch } from './helpers';

test.describe('DS09-4 cockpit presentation stays accessible', () => {
  test('two-switch controls work through 3D opening, encounter, bridge and chart', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await seedSettings(page);
    await page.goto('./');
    await twoSwitch(page, 'title-new');
    await twoSwitch(page, 'launch-start');
    await expect(page.locator('#scene-zone')).toBeVisible();
    await expect(page.locator('#scene-canvas')).toBeVisible();
    await expect(page.locator('.layout.has-3d')).toHaveCount(1);
    await expect(page.locator('[data-id="opening-skip"]')).toBeVisible();
    await twoSwitch(page, 'opening-skip');
    await expect(page.locator('#scene-zone')).toBeVisible();
    await expect(page.locator('[data-id="__reader-open"]')).toContainText('Read scene and choices');
    const before=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
    await twoSwitch(page,'__reader-open');
    const total=Number(await page.locator('#screen-body').getAttribute('data-total-pages'));
    let report='';
    for(let i=0;i<total;i++){
      report+=' '+await page.locator('.reader-sheet').innerText();
      if(i+1<total)await twoSwitch(page,'__reader-next');
    }
    expect(report).toContain('Choice details');
    await twoSwitch(page,'__reader-close');
    expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(before);
    await twoSwitch(page, 'ch-log');
    await twoSwitch(page, 'confirm-ok');
    await twoSwitch(page, 'enc-continue');
    await expect(page.locator('h1#screen-title')).toHaveText('Bridge');
    await expect(page.locator('#layout.bridge-theatre.has-3d #menu')).toBeVisible();
    await twoSwitch(page, 'br-nav');
    await expect(page.locator('h1#screen-title')).toHaveText('Navigation');
    await expect(page.locator('.navigation-brief .routemap')).toBeVisible();
    await expect(page.locator('#scene-zone')).toBeHidden();
    await expect(page.locator('#layout')).toHaveClass(/navigation-theatre/);
    await expect(page.locator('.navigation-stock')).toBeVisible();
    await twoSwitch(page, '__reader-open');
    await expect(page.locator('.reader-sheet')).toBeVisible();
    await twoSwitch(page, '__reader-close');
    await expect(page.locator('#layout')).toHaveClass(/navigation-theatre/);
    expect(errors).toEqual([]);
  });

  test('one-switch and reduced motion still allow skipping dialogue', async ({ page }) => {
    await seedSettings(page, { inputMode: 'one', reducedMotion: true, scanIntervalMs: 1100, firstDwellMs: 1100 });
    await page.goto('./');
    await oneSwitch(page, 'title-new');
    await oneSwitch(page, 'launch-start');
    await expect(page.locator('#scene-zone')).toBeVisible();
    await oneSwitch(page, 'opening-skip');
    await expect(page.locator('[data-id="ch-log"]')).toBeVisible();
    await expect(page.locator('h1#screen-title')).toHaveText('A Broadcast Without a Sender');
  });
  test('3D-off setting retains the opening, semantic choices and original artwork', async ({ page }) => {
    await seedSettings(page, { graphicsEnabled: false });
    await page.goto('./');
    await twoSwitch(page, 'title-new');
    await twoSwitch(page, 'launch-start');
    await expect(page.locator('#scene-zone')).toBeHidden();
    await expect(page.locator('.layout.has-3d')).toHaveCount(0);
    await expect(page.locator('[data-id="opening-skip"]')).toBeVisible();
    await twoSwitch(page, 'opening-skip');
    await expect(page.locator('[data-id="ch-log"]')).toBeVisible();
  });
});
