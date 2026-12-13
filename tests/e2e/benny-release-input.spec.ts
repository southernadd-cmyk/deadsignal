import { expect, test } from '@playwright/test';
import { seedSettings } from './helpers';

// Benny's Hub ACCESSIBILITY.md section 4: stationary menu actions occur on
// release, not down. A long switch press must not advance scan or commit.
test('Benny: two-switch selection occurs only on Enter release', async ({page}) => {
  await seedSettings(page,{inputMode:'two',debounceMs:0});
  await page.goto('./');
  await expect(page.locator('#screen-title')).toHaveText('DEAD SIGNAL');
  await expect(page.locator('.is-scan-focus')).toHaveAttribute('data-id','title-new');
  await page.keyboard.down('Enter');
  await page.waitForTimeout(150);
  await expect(page.locator('#screen-title')).toHaveText('DEAD SIGNAL');
  await page.keyboard.up('Enter');
  await expect(page.locator('#screen-title')).toHaveText('New expedition');
});

test('Benny: a long one-switch press freezes the scanned choice until release', async ({page}) => {
  await seedSettings(page,{inputMode:'one',debounceMs:0,scanIntervalMs:500,firstDwellMs:500});
  await page.goto('./');
  await expect(page.locator('#screen-title')).toHaveText('DEAD SIGNAL');
  const initial = await page.locator('.is-scan-focus').getAttribute('data-id');
  await page.keyboard.down('Enter');
  await page.waitForTimeout(1200);
  await expect(page.locator('.is-scan-focus')).toHaveAttribute('data-id',initial!);
  await expect(page.locator('#screen-title')).toHaveText('DEAD SIGNAL');
  await page.keyboard.up('Enter');
  await expect(page.locator('#screen-title')).toHaveText('New expedition');
});
