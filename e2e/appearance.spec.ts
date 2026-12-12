import { expect, test } from '@playwright/test';

test('follows the system until a theme is chosen and remembers it on reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  const main = page.getByRole('main');
  const system = page.getByRole('radio', { name: 'System' });
  await expect(system).toBeChecked();
  await expect(main).toHaveCSS('color-scheme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(main).toHaveCSS('color-scheme', 'light');

  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(main).toHaveCSS('color-scheme', 'dark');
  await page.reload();
  await expect(main).toHaveCSS('color-scheme', 'dark');

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(main).toHaveCSS('color-scheme', 'light');
  await system.click();
  await expect(main).toHaveCSS('color-scheme', 'dark');
});

test('the landing page fits narrow phone screens without horizontal scrolling', async ({
  page
}) => {
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 640 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width
    );
  }
});
