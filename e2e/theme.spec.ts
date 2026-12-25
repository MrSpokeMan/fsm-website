import { expect, type Page } from '@playwright/test';
import { expectScene, test } from './helpers';

const button = (page: Page) => page.getByRole('button', { name: 'Dark theme' });

async function expectTheme(page: Page, theme: 'light' | 'dark') {
  const dark = theme === 'dark';
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await expect(page.locator('html')).toHaveCSS('background-color', dark ? 'rgb(10, 10, 10)' : 'rgb(241, 241, 239)');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', dark ? '#0a0a0a' : '#f1f1ef');
  await expect(button(page)).toHaveAttribute('aria-pressed', String(dark));
}

test('the first visit follows the system, also when the system changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expectTheme(page, 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expectTheme(page, 'light');
});

test('the choice stays over pages, reload and Back, and wins over the system', async ({ page }) => {
  await page.goto('/');
  await button(page).click();
  await expectTheme(page, 'dark');
  await page.getByRole('link', { name: 'About', exact: true }).click();
  await expectScene(page, 'about');
  await expectTheme(page, 'dark');
  await page.reload();
  await expectTheme(page, 'dark');
  await button(page).click();
  await expectTheme(page, 'light');
  // the page in the history was left dark
  await page.goBack();
  await expectScene(page, 'intro');
  await expectTheme(page, 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByRole('link', { name: 'PL' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('the button works when storage throws', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = Storage.prototype.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  await page.goto('/');
  await expectTheme(page, 'light');
  await button(page).click();
  await expectTheme(page, 'dark');
  // a restore from the back-forward cache keeps the choice
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expectTheme(page, 'dark');
  await button(page).click();
  await expectTheme(page, 'light');
});

test('a stored theme is set before the first paint', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'dark');
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      observer.disconnect();
      document.body.dataset.firstTheme = document.documentElement.dataset.theme ?? 'none';
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-first-theme', 'dark');
});

test('a stored value that is not a theme is ignored', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', '"><img>'));
  await page.goto('/');
  await expectTheme(page, 'light');
});

test('the button works with the keyboard and is a full touch target', async ({ page }) => {
  await page.goto('/');
  await button(page).focus();
  await page.keyboard.press('Enter');
  await expectTheme(page, 'dark');
  await expect(button(page)).toHaveCSS('outline-style', 'solid');
  expect((await button(page).boundingBox())!.height).toBe(44);
});

const restore = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));

test('a restored page takes the choice that another page made', async ({ page }) => {
  await page.goto('/');
  await expectTheme(page, 'light');
  await page.evaluate(() => localStorage.setItem('theme', 'dark'));
  await restore(page);
  await expectTheme(page, 'dark');
});

test('a restored page keeps a choice that could not be stored', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'light');
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.goto('/');
  await button(page).click();
  await restore(page);
  await expectTheme(page, 'dark');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`${colorScheme}: a browser without :has() still shows the inverted scene`, async ({ page }) => {
    await page.route('**/*.css', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replaceAll(':has(', ':no-has(') });
    });
    await page.emulateMedia({ colorScheme });
    await page.goto('/#engineering');
    await expectScene(page, 'engineering');
    const paper = await page.locator('html').evaluate((el) => getComputedStyle(el).backgroundColor);
    await expect(page.locator('#engineering h2')).not.toHaveCSS('color', paper);
  });
}
