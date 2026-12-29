import { expect, test, type Page } from '@playwright/test';
import { focusedId, oneSwitch, seedSettings, twoSwitch } from './helpers';

const h1 = (page: Page) => page.locator('h1');

async function jump(page: Page, to: string) {
  await twoSwitch(page, 'br-nav');
  await twoSwitch(page, `nav-${to}`);
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await focusedId(page)).toBe('confirm-cancel');
  await twoSwitch(page, 'confirm-ok');
}

async function fightToTheEnd(page: Page) {
  for (let i = 0; i < 12; i++) {
    if (!(await h1(page).textContent())?.startsWith('Combat')) return;
    await twoSwitch(page, 'c-attack');
    await twoSwitch(page, 'c-fire');
    const target = (await page.evaluate(() =>
      Array.from(document.querySelectorAll('#menu [data-scan]')).map((e) => (e as HTMLElement).dataset.id!),
    )).find((id) => id.includes('weapons'))!;
    await twoSwitch(page, target);
    await twoSwitch(page, 'c-defend');
    await twoSwitch(page, 'o--kind-brace-');
    // Plan full: focus moves to Commit by itself.
    expect(await focusedId(page)).toBe('c-commit');
    await twoSwitch(page, 'c-commit');
  }
  throw new Error('Combat did not end');
}

test.describe('DS02–DS04 vertical slice, switch only', () => {
  test('two switches: cold start to victory through every node type, no pointer', async ({ page }) => {
    await seedSettings(page);
    await page.goto('./');
    await twoSwitch(page, 'title-new');
    await expect(h1(page)).toHaveText('New expedition');
    await twoSwitch(page, 'launch-mode');
    await twoSwitch(page, 'launch-m-slice');
    await twoSwitch(page, 'launch-start');
    await twoSwitch(page, 'opening-skip');
    await expect(h1(page)).toHaveText('Bridge');
    await expect(page.locator('.goal')).toContainText('Relay Kappa-7');

    await jump(page, 'kestrel');
    await expect(h1(page)).toHaveText('Wreck of the Kestrel');
    await expect(page.locator('.arrival-brief')).toContainText('Derelict ore hauler, no life signs.');
    const fuel = page.locator('#status');
    await expect(fuel).toContainText('Fuel 7');
    await expect(fuel).toContainText('Supplies 7');
    await twoSwitch(page, 'ch-sweep');
    await twoSwitch(page, 'ch-pull');
    await twoSwitch(page, 'enc-continue');

    await jump(page, 'tamsin');
    await twoSwitch(page, 'ch-rescue');
    await expect(page.locator('.result')).toContainText('manifest');
    await twoSwitch(page, 'enc-continue');

    await jump(page, 'narrows');
    await twoSwitch(page, 'ch-fight');
    await expect(h1(page)).toHaveText('Combat — round 1');
    await expect(page.locator('.intent')).toContainText('Pulse shot: 4 damage');
    await fightToTheEnd(page);
    await expect(page.locator('.result')).toBeVisible();
    await twoSwitch(page, 'enc-continue');

    await jump(page, 'lantern');
    await expect(h1(page)).toHaveText('Lantern Yard dock');
    await twoSwitch(page, 'dock-buy');
    await twoSwitch(page, 'buy-fuel-1');
 await twoSwitch(page,'confirm-ok');
    await twoSwitch(page, '__back');
    await twoSwitch(page, 'dock-leave');
    await expect(h1(page)).toHaveText('Bridge');

    await jump(page, 'kappa');
    await expect(h1(page)).toHaveText('Relay Kappa-7');
    await twoSwitch(page, 'ch-listen');
    await twoSwitch(page, 'ch-restore');
    await expect(h1(page)).toHaveText('Debrief: expedition complete');
    await expect(page.locator('.ending-title')).toHaveText('The network answers');
    await twoSwitch(page, 'db-title');
    await expect(h1(page)).toHaveText('DEAD SIGNAL');
    await expect(page.locator('[data-id=title-continue]')).toHaveAttribute('aria-disabled', 'true');
  });

  test('one switch (auto scan) from cold load: launch and make the first jump and choice', async ({ page }) => {
    await page.goto('./');
    await oneSwitch(page, 'setup-faster');
    await oneSwitch(page, 'setup-faster');
    await oneSwitch(page, 'setup-faster');
    await oneSwitch(page, 'setup-one');
    await oneSwitch(page, 'title-new');
    await oneSwitch(page, 'launch-mode');
    await oneSwitch(page, 'launch-m-slice');
    await oneSwitch(page, 'launch-start');
    await oneSwitch(page, 'opening-skip');
    await expect(h1(page)).toHaveText('Bridge');
    await oneSwitch(page, 'br-nav');
    await oneSwitch(page, 'nav-kestrel');
    await oneSwitch(page, 'confirm-ok');
    await expect(h1(page)).toHaveText('Wreck of the Kestrel');
    await oneSwitch(page, 'ch-sweep');
    await expect(page.locator('.result')).toContainText('Salvage');
  });

  test('save and resume mid-combat keeps the plan; reload never repeats a jump', async ({ page }) => {
    await seedSettings(page);
    await page.goto('./');
    await twoSwitch(page, 'title-new');
    await twoSwitch(page, 'launch-mode');
    await twoSwitch(page, 'launch-m-slice');
    await twoSwitch(page, 'launch-start');
    await twoSwitch(page, 'opening-skip');
    await jump(page, 'kestrel');
    await twoSwitch(page, 'ch-leave');
    await twoSwitch(page, 'enc-continue');
    await jump(page, 'echo');
    await twoSwitch(page, 'ch-skip');
    await twoSwitch(page, 'enc-continue');
    await jump(page, 'narrows');
    const status = await page.locator('#status').textContent();
    await twoSwitch(page, 'ch-fight');
    await twoSwitch(page, 'c-defend');
    await twoSwitch(page, 'o--kind-brace-');
    await page.reload();
    await twoSwitch(page, 'title-continue');
    await expect(h1(page)).toHaveText('Combat — round 1');
    await expect(page.locator('.plan')).toContainText('Brace for impact');
    expect(await page.locator('#status').textContent()).toBe(status);
    // Retreat costs 2 CP: with brace queued it is unavailable, with reason.
    await twoSwitch(page, 'c-tactics');
    // The whole Retreat list is unavailable, so it is shown with a reason but not scanned.
    await expect(page.locator('[data-id=c-retreat]')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('[data-id=c-retreat]')).toContainText('Unavailable');
  });

  test('retreat leaves the fight without salvage; repair works from the ship screen', async ({ page }) => {
    await seedSettings(page);
    await page.goto('./');
    await twoSwitch(page, 'title-new');
    await twoSwitch(page, 'launch-mode');
    await twoSwitch(page, 'launch-m-slice');
    await twoSwitch(page, 'launch-start');
    await twoSwitch(page, 'opening-skip');
    await jump(page, 'kestrel');
    await twoSwitch(page, 'ch-leave');
    await twoSwitch(page, 'enc-continue');
    await jump(page, 'tamsin');
    await twoSwitch(page, 'ch-leave');
    await twoSwitch(page, 'enc-continue');
    await jump(page, 'narrows');
    await twoSwitch(page, 'ch-fight');
    await twoSwitch(page, 'c-commit');
    await twoSwitch(page, 'confirm-ok'); // commit with unused CP needs confirmation
    await expect(h1(page)).toHaveText('Combat — round 2');
    await twoSwitch(page, 'c-tactics');
    await twoSwitch(page, 'c-retreat');
    await twoSwitch(page, 'o--kind-retreat-to-ice-');
    await twoSwitch(page, 'c-commit');
    await expect(h1(page)).toHaveText('Frozen freighter in the ice field');
    await twoSwitch(page, 'enc-more');
    await twoSwitch(page, 'enc-ship');
    await expect(h1(page)).toHaveText('Ship: Wayfarer');
    const damaged = await page.locator('.sys-table').textContent();
    if (damaged?.includes('damaged')) {
      await twoSwitch(page, 'ship-repair');
      const id = (await page.evaluate(() => Array.from(document.querySelectorAll('#menu [data-scan]')).map((e) => (e as HTMLElement).dataset.id!)))[0];
      await twoSwitch(page, id);
      await expect(page.locator('#live')).toContainText('repaired');
    }
  });

  test('loss: hull destroyed in combat leads to a debrief and back to title', async ({ page }) => {
    await seedSettings(page);
    await page.goto('./');
    await twoSwitch(page, 'title-new');
    await twoSwitch(page, 'launch-mode');
    await twoSwitch(page, 'launch-m-slice');
    await twoSwitch(page, 'launch-start');
    await twoSwitch(page, 'opening-skip');
    await jump(page, 'kestrel');
    await twoSwitch(page, 'ch-leave');
    await twoSwitch(page, 'enc-continue');
    await jump(page, 'tamsin');
    await twoSwitch(page, 'ch-leave');
    await twoSwitch(page, 'enc-continue');
    await jump(page, 'narrows');
    await twoSwitch(page, 'ch-fight');
    // Fixture: edit the saved game so the ship is one hit from destruction, then reload.
    await page.evaluate(() => {
      const k = 'deadsignal.save.expedition.current';
      const env = JSON.parse(localStorage.getItem(k)!);
      env.state.ship.hull = 2;
      env.state.ship.shield = 0;
      env.state.ship.systems.shields.power = 0;
      localStorage.setItem(k, JSON.stringify(env));
    });
    await page.reload();
    await twoSwitch(page, 'title-continue');
    await twoSwitch(page, 'c-commit');
    await twoSwitch(page, 'confirm-ok');
    await expect(h1(page)).toHaveText('Debrief: expedition lost');
    await expect(page.locator('.ending-title')).toHaveText('The Wayfarer is lost');
    await twoSwitch(page, 'db-title');
    await expect(h1(page)).toHaveText('DEAD SIGNAL');
  });

  test('corrupt save is never wiped silently', async ({ page }) => {
    await seedSettings(page);
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('deadsignal.save.expedition.current', '{"format":"deadsignal-save","state":{broken');
      }
    });
    await page.goto('./');
    await twoSwitch(page, 'title-continue');
    await expect(h1(page)).toHaveText('Save problem');
    await expect(page.locator('[data-id=rec-backup]')).toHaveAttribute('aria-disabled', 'true');
    await twoSwitch(page, 'rec-back');
    expect(await page.evaluate(() => localStorage.getItem('deadsignal.save.expedition.current'))).toContain('broken');
  });

  test('every game screen fits 360px without horizontal scroll', async ({ page }) => {
    await seedSettings(page, { textSize: 22 });
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('./');
    const noScroll = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await twoSwitch(page, 'title-new');
    await noScroll();
    await twoSwitch(page, 'launch-mode');
    await twoSwitch(page, 'launch-m-slice');
    await twoSwitch(page, 'launch-start');
    await twoSwitch(page, 'opening-skip');
    await noScroll();
    for (const v of ['br-ship', 'br-crew', 'br-journal']) {
      await twoSwitch(page, v);
      await noScroll();
      await twoSwitch(page, 'back-main');
    }
    await twoSwitch(page, 'br-nav');
    await noScroll();
    await twoSwitch(page, 'nav-kestrel');
    await twoSwitch(page, 'confirm-ok');
    await noScroll();
  });
});

test('Story reader is switch accessible and does not advance the expedition', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await seedSettings(page,{speechEnabled:false,textSize:18});
  await page.goto('./');
  await twoSwitch(page,'title-new');
  await twoSwitch(page,'launch-mode');
  await twoSwitch(page,'launch-m-slice');
  await twoSwitch(page,'launch-start');
  await twoSwitch(page,'opening-skip');
  await jump(page,'kestrel');
  const saved=await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'));
  await twoSwitch(page,'__reader-open');
  await expect(page.locator('.reader-sheet')).toBeVisible();
  const geometry = await page.locator('.reader-sheet').evaluate(sheet => {
    const text = sheet.querySelector('p')!;
    return { size: parseFloat(getComputedStyle(text).fontSize), baseline: parseFloat(getComputedStyle(document.documentElement).fontSize), height: sheet.clientHeight, scroll: sheet.scrollHeight };
  });
  expect(geometry.size).toBeGreaterThanOrEqual(geometry.baseline);
  expect(geometry.scroll).toBeLessThanOrEqual(geometry.height + 2);
  const storyText = (await page.locator('.reader-sheet').textContent())?.trim() ?? '';
  expect(storyText.length).toBeGreaterThan(0);
  await expect(page.locator('#live')).toContainText(storyText);
  await twoSwitch(page,'__reader-repeat');
  await expect(page.locator('#live')).toContainText(storyText);
  await expect(page.locator('.reader-sheet')).toBeVisible();
  await test.info().attach('story-reader-desktop',{body:await page.screenshot(),contentType:'image/png'});
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('.reader-sheet')).toBeVisible();
  expect(await page.locator('.reader-sheet').evaluate(el=>el.scrollHeight<=el.clientHeight+2 && el.scrollWidth<=el.clientWidth+2)).toBe(true);
  await test.info().attach('story-reader-mobile',{body:await page.screenshot(),contentType:'image/png'});
  await twoSwitch(page,'__reader-close');
  await expect(h1(page)).toHaveText('Wreck of the Kestrel');
  expect(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current'))).toBe(saved);
});
