import { expect, test, type Page } from '@playwright/test';
import { focusedId, seedSettings, twoSwitch } from './helpers';

const h1 = (page: Page) => page.locator('h1');

/** Two-switch helper that also counts activations (Next presses + 1 Select). */
function counter(page: Page) {
  const counts: number[] = [];
  return {
    counts,
    async go(id: string) {
      counts.push((await twoSwitch(page, id)) + 1);
    },
  };
}

async function jump(_page: Page, to: string, go: (id: string) => Promise<void>) {
  await go('br-nav');
  await go(`nav-${to}`);
  await go('confirm-ok');
}

test.describe('DS05 complete vertical slice', () => {
  test('tutorial: controls practice, hints, and it never touches the expedition save', async ({ page }) => {
    await seedSettings(page);
    await page.goto('./');
    await twoSwitch(page, 'title-new');
    await twoSwitch(page, 'launch-mode');
    await twoSwitch(page, 'launch-m-slice');
    await twoSwitch(page, 'launch-start');
    await twoSwitch(page, 'opening-skip');
    await expect(h1(page)).toHaveText('Bridge');
    await twoSwitch(page, 'br-pause');
    await twoSwitch(page, 'pa-quit');
    // Save and return writes the expedition save (DSQA03); from here the tutorial must not touch it.
    const expedition = await page.evaluate(() => localStorage.getItem('deadsignal.save.expedition.current'));
    expect(expedition).not.toBeNull();
    await twoSwitch(page, 'title-tutorial');
    await expect(h1(page)).toHaveText('Tutorial: controls');
    await expect(page.locator('#hint')).toContainText('Ready');
    await twoSwitch(page, 'prac-a');
    await expect(page.locator('#live')).toContainText('Nicely done');
    await twoSwitch(page, 'prac-ready');
    await expect(h1(page)).toHaveText('Bridge');
    await expect(page.locator('#hint')).toContainText('Navigate');
    await twoSwitch(page, 'br-nav');
    await expect(page.locator('#hint')).toContainText('fuel');
    await twoSwitch(page, 'nav-kestrel');
    await twoSwitch(page, 'confirm-ok');
    await expect(page.locator('#hint')).toContainText('cost');
    expect(await page.evaluate(() => localStorage.getItem('deadsignal.save.expedition.current'))).toBe(expedition);
    // Tutorial difficulty is Story: more fuel.
    await expect(page.locator('#status')).toContainText('Fuel 11');
    // Leave and come back: resume is offered, expedition still intact.
    await twoSwitch(page, 'enc-more');
    await twoSwitch(page, 'enc-pause');
    await twoSwitch(page, 'pa-quit');
    await twoSwitch(page, 'title-tutorial');
    await expect(page.getByRole('dialog')).toContainText('tutorial voyage in progress');
    await twoSwitch(page, 'tut-resume');
    await expect(h1(page)).toHaveText('Wreck of the Kestrel');
  });

  test('switch-only loss with no save editing: Hard, no defence, until the ship is lost', async ({ page }) => {
    await seedSettings(page);
    await page.goto('./');
    await twoSwitch(page, 'title-new');
    await twoSwitch(page, 'launch-diff');
    await twoSwitch(page, 'launch-d-hard');
    await twoSwitch(page, 'launch-mode');
    await twoSwitch(page, 'launch-m-slice');
    await twoSwitch(page, 'launch-start');
    await twoSwitch(page, 'opening-skip');
    const go = async (id: string) => void (await twoSwitch(page, id));
    await jump(page, 'kestrel', go);
    await go('ch-leave');
    await go('enc-continue');
    await jump(page, 'tamsin', go);
    await go('ch-leave');
    await go('enc-continue');
    await jump(page, 'narrows', go);
    await go('ch-fight');
    // Strip shields to the reserve, then take every hit.
    await go('c-ops');
    await go('c-divert');
    await go('c-dv-shields');
    await go('c-dv-shields-reserve');
    await go('o--kind-divert-from-shields-to-reserve-amount-1-');
    for (let round = 0; round < 40; round++) {
      const t = (await h1(page).textContent()) ?? '';
      if (!t.startsWith('Combat')) break;
      // While last round's orders are offered again, an empty commit is under Plan.
      if (!(await page.locator('[data-id="c-commit"]').count())) await go('c-plan');
      await go('c-commit');
      if (await page.getByRole('dialog').count()) await go('confirm-ok');
    }
    await expect(h1(page)).toHaveText('Debrief: expedition lost');
    await expect(page.locator('.ending-title')).toHaveText(/lost|No one left/);
    await go('db-new');
    await expect(h1(page)).toHaveText('New expedition');
  });

  test('two-switch activations per common action stay within the target of 6', async ({ page }) => {
    await seedSettings(page);
    await page.goto('./');
    const c = counter(page);
    await c.go('title-new');
    await c.go('launch-mode');
    await c.go('launch-m-slice');
    await c.go('launch-start');
    await c.go('opening-skip');
    await jump(page, 'kestrel', c.go);
    await c.go('ch-sweep');
    await c.go('ch-pull');
    await c.go('enc-continue');
    await jump(page, 'tamsin', c.go);
    await c.go('ch-rescue');
    await c.go('enc-continue');
    await jump(page, 'narrows', c.go);
    await c.go('ch-fight');
    await c.go('c-attack');
    await c.go('o--kind-fire-target-weapons-');
    await c.go('c-defend');
    await c.go('o--kind-brace-');
    await c.go('c-commit');
    const avg = c.counts.reduce((a, b) => a + b, 0) / c.counts.length;
    const max = Math.max(...c.counts);
    test.info().annotations.push({ type: 'activations', description: `avg ${avg.toFixed(2)}, max ${max}, n ${c.counts.length}` });
    console.log(`two-switch activations per action: avg ${avg.toFixed(2)}, max ${max}, n ${c.counts.length}`);
    expect(avg).toBeLessThanOrEqual(6);
    expect(max).toBeLessThanOrEqual(7);
  });

  test('200% zoom equivalent (683×384): no horizontal scroll and focus stays on screen', async ({ page }) => {
    await seedSettings(page);
    await page.setViewportSize({ width: 683, height: 384 });
    await page.goto('./');
    const check = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      const box = await page.evaluate(() => {
        const r = document.querySelector('.is-scan-focus')!.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, h: innerHeight };
      });
      expect(box.top).toBeGreaterThanOrEqual(-1);
      expect(box.bottom).toBeLessThanOrEqual(box.h + 1);
    };
    await check();
    await twoSwitch(page, 'title-new');
    await check();
    await twoSwitch(page, 'launch-mode');
    await twoSwitch(page, 'launch-m-slice');
    await twoSwitch(page, 'launch-start');
    await twoSwitch(page, 'opening-skip');
    await check();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Space');
      await check();
    }
    expect(await focusedId(page)).toBeTruthy();
  });
});
