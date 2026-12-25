import { expect, type Page } from '@playwright/test';
import { expectScene, scrollToScene, test } from './helpers';

const link = (page: Page, name: 'PL' | 'EN') => page.getByRole('group').getByRole('link', { name });

/** The script writes `hash`, which makes the attribute absolute: compare the path and the hash. */
const expectTarget = (page: Page, name: 'PL' | 'EN', target: string) =>
  expect.poll(() => link(page, name).evaluate((a: HTMLAnchorElement) => a.pathname + a.hash)).toBe(target);

test('the language link keeps the scene that the reader scrolled to', async ({ page }) => {
  await page.goto('/');
  await expectScene(page, 'intro');
  await expectTarget(page, 'PL', '/pl/');
  await scrollToScene(page, 3);
  await expectScene(page, 'software');
  await expectTarget(page, 'PL', '/pl/#software');
  await link(page, 'PL').click();
  await expect(page).toHaveURL(/\/pl\/#software$/);
  await expectScene(page, 'software');
  await expect(page.locator('#software h2')).toHaveText('Oprogramowanie wokół nich.');
  await scrollToScene(page, 4);
  await expectScene(page, 'advisory');
  await link(page, 'EN').click();
  await expect(page).toHaveURL(/\/#advisory$/);
  await expectScene(page, 'advisory');
});

test('the language link keeps the scene on the stacked page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about');
  await page.locator('#search').evaluate((el) => el.scrollIntoView());
  await expectTarget(page, 'PL', '/pl/about#search');
  // not click(): the header is at the page top there, so Playwright would scroll up first and change the scene
  await link(page, 'PL').evaluate((a: HTMLAnchorElement) => a.click());
  await expect(page).toHaveURL(/\/pl\/about#search$/);
  await expect(page.locator('#search h2')).toBeInViewport();
  // a landing on a hash sets the link before any scroll
  await expectTarget(page, 'EN', '/about#search');
});

for (const [path, other, title, nav] of [
  ['/pl/', '/', 'FSM Engineering Advisory Labs', 'Strona główna'],
  ['/pl/about', '/about', 'O nas | FSM Engineering Advisory Labs', 'O nas'],
] as const) {
  test(`${path}: names, links and the current page are Polish`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
    await expect(page).toHaveTitle(title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', await page.locator('[data-scene] .scene__text').first().innerText());
    const main = page.getByRole('navigation', { name: 'Główna' });
    await expect(main.getByRole('link', { name: 'Strona główna' })).toBeVisible();
    await expect(main.getByRole('link', { name: 'O nas' })).toBeVisible();
    await expect(main.locator('[aria-current="page"]')).toHaveAccessibleName(nav);
    await expect(page.getByRole('navigation', { name: 'Sceny' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Przejdź do treści' })).toBeAttached();
    await expect(page.getByRole('link', { name: 'FSM Engineering Advisory Labs, strona główna' })).toHaveAttribute('href', '/pl/');
    await expect(page.getByRole('button', { name: 'Ciemny motyw' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Język' }).locator('[aria-current]')).toHaveText('PL');
    await expectTarget(page, 'EN', other);
    await expect(link(page, 'EN')).toHaveAttribute('hreflang', 'en');
    await expect(link(page, 'EN')).toHaveAttribute('lang', 'en');
    const internal = await page.locator('a[href^="/"]:not([data-lang-link])').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
    expect(internal.filter((href) => !href.startsWith('/pl/'))).toEqual([]);
  });
}

test('the Polish internal links stay in Polish', async ({ page }) => {
  await page.goto('/pl/#people');
  await expectScene(page, 'people');
  await page.getByRole('link', { name: 'Poznaj zespół' }).click();
  await expect(page).toHaveURL(/\/pl\/about$/);
  await scrollToScene(page, 9);
  await expectScene(page, 'next');
  await page.getByRole('link', { name: 'Zobacz, co robimy' }).click();
  await expect(page).toHaveURL(/\/pl\/#agents$/);
  await expectScene(page, 'agents');
});

test.describe('no JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the language link opens the same page; there is no theme button', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('[data-theme-toggle]')).toBeHidden();
    await link(page, 'PL').click();
    await expect(page).toHaveURL(/\/pl\/about$/);
    await expect(page.locator('h1')).toHaveText('Ludzie, którzy tworzą FSM.');
    await expect(page.locator('[data-theme-toggle]')).toBeHidden();
    await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(241, 241, 239)');
  });
});

for (const [width, height] of [[1280, 720], [390, 844]] as const) {
  for (const path of ['/', '/about']) {
    test(`${path} stacked at ${width}x${height}: every jump, the end and the top give the right link`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      const ids = await page.locator('[data-scene]').evaluateAll((all) => all.map((el) => el.id));
      const target = (hash: string) => expectTarget(page, 'PL', (path === '/' ? '/pl/' : '/pl/about') + hash);
      for (const id of ids.slice(1)) {
        await page.evaluate((hash) => (location.hash = hash), id);
        await target(`#${id}`);
      }
      // the end of the page, reached by hand: no hash asks for another scene
      await page.evaluate(() => {
        history.replaceState(null, '', location.pathname);
        window.scrollTo(0, 0);
      });
      await target('');
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await target(`#${ids.at(-1)}`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await target('');
    });
  }
}
