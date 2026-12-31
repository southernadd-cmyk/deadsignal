import { expect, test } from '@playwright/test';
import { focusedId, oneSwitch, seedSettings, twoSwitch } from './helpers';

test.describe('DS01 cold launch and switch access', () => {
  test('cold boot with Space only: auto-scan setup, title, settings, back — no pointer', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('h1')).toHaveText('Welcome aboard');
    // Auto scanning moves focus without any input.
    await expect.poll(() => focusedId(page), { timeout: 10_000 }).toBe('setup-two');
    await oneSwitch(page, 'setup-one');
    await expect(page.locator('h1')).toHaveText('DEAD SIGNAL');
    await oneSwitch(page, 'title-settings');
    await expect(page.locator('h1')).toHaveText('Accessibility and settings');
    await oneSwitch(page, 'set-back');
    await expect(page.locator('h1')).toHaveText('DEAD SIGNAL');
    // Setting persisted: reload goes straight to the title.
    await page.reload();
    await expect(page.locator('h1')).toHaveText('DEAD SIGNAL');
  });

  test('cold boot with Enter only also works in the first-launch bootstrap', async ({ page }) => {
    await page.goto('./');
    await oneSwitch(page, 'setup-one', 'Enter');
    await expect(page.locator('h1')).toHaveText('DEAD SIGNAL');
  });

  test('two-switch mode chosen at first launch: Next/Select only, no auto-advance', async ({ page }) => {
    await page.goto('./');
    await oneSwitch(page, 'setup-two');
    await expect(page.getByRole('dialog')).toContainText('Two-switch mode is now on');
    expect(await focusedId(page)).toBe('mode-keep');
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter');
    await expect(page.locator('h1')).toHaveText('DEAD SIGNAL');
    const before = await focusedId(page);
    await page.waitForTimeout(3000);
    expect(await focusedId(page)).toBe(before);
    // Default 250 ms debounce is active: press at a human pace.
    await twoSwitch(page, 'title-settings', { gap: 300 });
    await expect(page.locator('h1')).toHaveText('Accessibility and settings');
  });

  test('two-switch check reverts to one-switch if nothing is selected', async ({ page }) => {
    await page.clock.install();
    await page.goto('./');
    await expect.poll(() => focusedId(page)).toBe('setup-one');
    await page.clock.runFor(2100);
    await expect.poll(() => focusedId(page)).toBe('setup-two');
    await page.keyboard.press('Space');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.clock.runFor(31_000);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe('one');
  });

  test('scan wraps, disabled items are skipped, Back returns focus to the group', async ({ page }) => {
    await seedSettings(page);
    await page.goto('./');
    // Continue/New/Tutorial disabled in DS01 are not scannable.
    const ids = await page.evaluate(() => Array.from(document.querySelectorAll('[data-scan]')).map((e) => (e as HTMLElement).dataset.id));
    expect(ids[0]).not.toBe('title-continue');
    await twoSwitch(page, 'title-settings');
    await twoSwitch(page, 'set-g-timing');
    expect(await focusedId(page)).toBe('set-scanIntervalMs-up');
    await twoSwitch(page, '__back');
    expect(await focusedId(page)).toBe('set-g-timing');
    // Wrap: pressing Next past the last item returns to the first.
    const n = (await page.locator('#layout [data-scan]').count());
    for (let i = 0; i < n; i++) await page.keyboard.press('Space');
    expect(await focusedId(page)).toBe('set-g-timing');
  });

  test('held key and OS auto-repeat count as one press; debounce filters bounce', async ({ page }) => {
    await seedSettings(page, { debounceMs: 250 });
    await page.goto('./');
    await twoSwitch(page, 'title-settings', { gap: 300 });
    await twoSwitch(page, 'set-g-controls', { gap: 300 });
    await twoSwitch(page, 'set-test', { gap: 300 });
    await expect(page.locator('h1')).toHaveText('Test your switches');
    const start = await focusedId(page);
    // Hold Space: one keydown, then repeats.
    await page.keyboard.down('Space');
    await page.evaluate(() => {
      for (let i = 0; i < 5; i++) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', repeat: true, bubbles: true }));
    });
    await page.keyboard.up('Space');
    await expect(page.locator('[data-test=accepted]')).toHaveText('1');
    expect(await focusedId(page)).not.toBe(start);
    // A bounce inside the debounce window is ignored.
    await page.waitForTimeout(300);
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    await expect(page.locator('[data-test=accepted]')).toHaveText('2');
    await expect(page.locator('[data-test=ignored]')).not.toHaveText('0');
  });

  test('confirm dialog: Cancel is first and focused; focus returns to opener', async ({ page }) => {
    await seedSettings(page);
    await page.goto('./');
    await twoSwitch(page, 'title-settings');
    await twoSwitch(page, 'set-g-controls');
    await twoSwitch(page, 'set-reset-keys');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    expect(await focusedId(page)).toBe('confirm-cancel');
    const first = await dialog.locator('[data-scan]').first().getAttribute('data-id');
    expect(first).toBe('confirm-cancel');
    // Focus is confined to the dialog.
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Space');
      expect(['confirm-cancel', 'confirm-ok']).toContain(await focusedId(page));
    }
    await twoSwitch(page, 'confirm-cancel');
    await expect(dialog).toHaveCount(0);
    expect(await focusedId(page)).toBe('set-reset-keys');
  });

  test('speech unsupported: game still works and says so honestly', async ({ page }) => {
    await page.addInitScript(() => {
      // @ts-expect-error simulate a browser without speech
      delete window.speechSynthesis;
      // @ts-expect-error simulate a browser without speech
      delete window.SpeechSynthesisUtterance;
    });
    await page.goto('./');
    const speechBtn = page.locator('[data-id=setup-speech]');
    await expect(speechBtn).toHaveAttribute('aria-disabled', 'true');
    await expect(speechBtn).toContainText('not available');
    await oneSwitch(page, 'setup-one');
    await expect(page.locator('h1')).toHaveText('DEAD SIGNAL');
  });

  test('window blur stops scanning; focus resumes it', async ({ page }) => {
    await seedSettings(page, { inputMode: 'one', scanIntervalMs: 500, firstDwellMs: 500 });
    await page.goto('./');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    const held = await focusedId(page);
    await page.waitForTimeout(1500);
    expect(await focusedId(page)).toBe(held);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect.poll(() => focusedId(page), { timeout: 3000 }).not.toBe(held);
  });

  test('pause scanning: next press only resumes', async ({ page }) => {
    await seedSettings(page, { inputMode: 'one', scanIntervalMs: 500, firstDwellMs: 500 });
    await page.goto('./');
    await oneSwitch(page, '__pausescan');
    await expect(page.locator('[data-scan-pause-status]')).toBeVisible();
    await expect(page.locator('[data-id=__pausescan]')).toContainText('Resume scanning');
    const h = await page.locator('h1').textContent();
    await page.keyboard.press('Space');
    await expect(page.locator('[data-scan-pause-status]')).toBeHidden();
    await expect(page.locator('[data-id=__pausescan]')).toContainText('Pause scanning');
    expect(await page.locator('h1').textContent()).toBe(h);
  });

  test('pointer still works', async ({ page }) => {
    await seedSettings(page);
    await page.goto('./');
    await page.getByRole('button', { name: /Endings, clues and credits/ }).click();
    await page.getByRole('button', { name: /Credits/ }).click();
    await expect(page.locator('h1')).toHaveText('Credits');
  });

  for (const [w, h] of [[360, 740], [1366, 768]] as const) {
    test(`no horizontal scroll at ${w}px, text size 26`, async ({ page }) => {
      await seedSettings(page, { textSize: 26 });
      await page.setViewportSize({ width: w, height: h });
      await page.goto('./');
      await twoSwitch(page, 'title-settings');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const minH = await page.evaluate(() => Math.min(...Array.from(document.querySelectorAll('.menu .act')).map((b) => b.getBoundingClientRect().height)));
      expect(minH).toBeGreaterThanOrEqual(48);
    });
  }
});
