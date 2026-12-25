import { expect } from '@playwright/test';
import { expectScene, pages, scrollToScene, test } from './helpers';

test('a nav link moves to its scene and focuses the heading', async ({ page }) => {
  await page.goto('/');
  const link = page.getByRole('link', { name: 'Advisory', exact: true });
  await link.focus();
  await page.keyboard.press('Enter');
  await expectScene(page, 'advisory');
  await expect(page.locator('#advisory h2')).toBeFocused();
  await expect(page).toHaveURL(/#advisory$/);
});

test('every nav link on /about works with the mouse', async ({ page }) => {
  await page.goto('/about');
  for (const { id, nav } of pages[1]!.scenes) {
    await page.locator('[data-scene-nav]').getByRole('link', { name: nav, exact: true }).click();
    await expectScene(page, id);
  }
});

test('reload, back and forward keep the scene', async ({ page }) => {
  await page.goto('/');
  await scrollToScene(page, 3);
  await expectScene(page, 'software');
  await expect.poll(() => page.evaluate(() => history.state?.scene)).toBe(3); // throttled write
  await page.reload();
  await expectScene(page, 'software');

  await page.getByRole('link', { name: 'Team', exact: true }).click();
  await expectScene(page, 'people');
  await page.goBack();
  await expectScene(page, 'software');
  await page.goForward();
  await expectScene(page, 'people');

  await page.getByRole('link', { name: 'Meet the team' }).click();
  await expectScene(page, 'about');
  await page.goBack();
  await expectScene(page, 'people');
});

test('a hash typed on the page moves to the scene', async ({ page }) => {
  await page.goto('/#engineering');
  await expectScene(page, 'engineering');
  await page.evaluate(() => (location.hash = '#agents'));
  await expectScene(page, 'agents');
});

test('keyboard and wheel keep native scrolling', async ({ page }) => {
  await page.goto('/');
  await expectScene(page, 'intro');
  // the browser drops scroll keys that arrive before the page has painted
  await expect(page.locator('html')).toHaveClass(/particles-ready/);
  const y = () => page.evaluate(() => window.scrollY);
  // Chromium drops a synthetic scroll key now and then under load: press until the page answers.
  const press = (key: string, answer: () => Promise<void>) =>
    expect(async () => {
      await page.keyboard.press(key);
      await answer();
    }).toPass({ timeout: 20_000 });
  for (const key of ['ArrowDown', 'PageDown', 'Space']) {
    const before = await y();
    await press(key, () => expect.poll(y, { timeout: 1000 }).toBeGreaterThan(before));
    // keyboard scrolling is smooth: a key that arrives during it can be dropped
    await page.evaluate(() => new Promise<void>((done) => {
      let last = -1;
      const check = () => (window.scrollY === last ? done() : ((last = window.scrollY), setTimeout(check, 150)));
      check();
    }));
  }
  await press('End', () => expect.poll(() => page.locator('[data-active]').getAttribute('id'), { timeout: 2000 }).toBe('people'));
  await page.keyboard.press('PageUp');
  // 0, not only the intro scene: the wheel must not arrive during the smooth scroll
  await press('Home', () => expect.poll(y, { timeout: 2000 }).toBe(0));
  await expectScene(page, 'intro');
  await page.mouse.wheel(0, 900);
  await expectScene(page, 'fsm');
});

test('the skip link does not move the reader', async ({ page }) => {
  await page.goto('/#software');
  await expectScene(page, 'software');
  await page.getByRole('link', { name: 'Skip to content' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#software h2')).toBeFocused();
  await expectScene(page, 'software');
});

test('reduced motion and low viewports switch modes both ways and keep the scene', async ({ page }) => {
  await page.goto('/#software');
  await expectScene(page, 'software');
  const html = page.locator('html');
  const modes = [
    [() => page.emulateMedia({ reducedMotion: 'reduce' }), () => page.emulateMedia({ reducedMotion: 'no-preference' })],
    [() => page.setViewportSize({ width: 844, height: 390 }), () => page.setViewportSize({ width: 1280, height: 720 })],
  ] as const;
  for (const [stack, restore] of [...modes, ...modes]) {
    await stack();
    await expect(html).not.toHaveClass(/enhanced/);
    await expect(page.locator('#software h2')).toBeInViewport();
    await expect(page.locator('[inert]')).toHaveCount(0);
    await restore();
    await expect(html).toHaveClass(/enhanced/);
    await expectScene(page, 'software');
  }
  await expect(html).toHaveClass(/particles-ready/);
});

test('a resize keeps the scene', async ({ page }) => {
  await page.goto('/#advisory');
  await expectScene(page, 'advisory');
  for (const size of [{ width: 375, height: 667 }, { width: 375, height: 600 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size);
    await expect
      .poll(() => page.evaluate(() => window.scrollY / document.querySelector<HTMLElement>('[data-stage]')!.offsetHeight))
      .toBeCloseTo(4, 1);
    await expectScene(page, 'advisory');
  }
});

test('focus follows when the reader scrolls away from a focused scene link', async ({ page }) => {
  await page.goto('/#people');
  await expectScene(page, 'people');
  await page.getByRole('link', { name: 'Meet the team' }).focus();
  await scrollToScene(page, 3);
  await expectScene(page, 'software');
  await expect(page.locator('#software h2')).toBeFocused();
});

test('focus outside the scenes stays where it is', async ({ page }) => {
  await page.goto('/#people');
  await expectScene(page, 'people');
  const header = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' });
  await header.focus();
  await scrollToScene(page, 3);
  await expectScene(page, 'software');
  await expect(header).toBeFocused();
});
