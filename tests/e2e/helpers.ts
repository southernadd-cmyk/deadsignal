import { expect, type Page } from '@playwright/test';

/** Pre-seed settings so long playthroughs run fast. Cold-boot tests do not use this. */
export async function seedSettings(page: Page, patch: Record<string, unknown> = {}) {
  await page.addInitScript((p) => {
    if (!localStorage.getItem('deadsignal.settings.v1')) {
      localStorage.setItem(
        'deadsignal.settings.v1',
        JSON.stringify({ version: 1, firstLaunchDone: true, inputMode: 'two', debounceMs: 0, scanIntervalMs: 500, firstDwellMs: 500, ...p }),
      );
    }
  }, patch);
}

export const focusedId = (page: Page) =>
  page.evaluate(() => (document.querySelector('.is-scan-focus') as HTMLElement | null)?.dataset.id ?? null);

export const focusedLabel = (page: Page) =>
  page.evaluate(() => document.querySelector('.is-scan-focus .act-label')?.textContent ?? null);

/** One-switch: wait (without pressing) until the scanner highlights `id`, then press Space once. */
export async function oneSwitch(page: Page, id: string, key = 'Space', timeout = 30_000) {
  // Leave the default 250 ms debounce window after any previous press, as a person would.
  await page.waitForTimeout(300);
  await expect.poll(() => focusedId(page), { timeout, intervals: [50] }).toBe(id);
  await page.keyboard.press(key);
}

/** Two-switch: press Next (Space) until `id` is focused, then Select (Enter). */
export async function twoSwitch(page: Page, id: string, opts: { gap?: number; max?: number } = {}) {
  const max = opts.max ?? 40;
  for (let i = 0; i < max; i++) {
    const cur = await focusedId(page);
    if (cur === id) {
      await page.keyboard.press('Enter');
      if (opts.gap) await page.waitForTimeout(opts.gap);
      return i;
    }
    await page.keyboard.press('Space');
    if (opts.gap) await page.waitForTimeout(opts.gap);
  }
  const visible = await page.evaluate(() => Array.from(document.querySelectorAll('[data-scan]')).map((e) => (e as HTMLElement).dataset.id));
  throw new Error(`Could not reach ${id} with Next presses. Scannable: ${visible.join(', ')}`);
}

export async function heading(page: Page) {
  return page.locator('h1#screen-title').textContent();
}
