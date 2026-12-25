import { expect } from '@playwright/test';
import { expectScene, headerWraps, pages, scrollToScene, test } from './helpers';

for (const { path, scenes } of pages) {
  test(`${path}: scroll changes the scene`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('html')).toHaveClass(/enhanced/);
    for (const [i, scene] of [...scenes.entries(), [0, scenes[0]!] as const]) {
      // WebKit under load can drop the event of a scripted scroll: scroll again until the page answers
      await expect(async () => {
        await scrollToScene(page, i + 0.02);
        await scrollToScene(page, i);
        await expect(page.locator('[data-scene][data-active]')).toHaveAttribute('id', scene.id, { timeout: 2000 });
      }).toPass({ timeout: 20_000 });
      await expectScene(page, scene.id);
      await expect(page.locator(`#${scene.id} h1, #${scene.id} h2`)).toBeAttached();
    }
  });

  // here, so that Firefox and WebKit measure their own text too
  test(`${path}: the header is one row at 320 px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(path);
    await expect(page.locator('html')).toHaveClass(/enhanced/);
    await page.evaluate(() => document.fonts.ready);
    expect(await headerWraps(page)).toBe(false);
  });
}

test('a hash link from /about lands on the scene', async ({ page }) => {
  await page.goto('/about#next');
  await expectScene(page, 'next');
  await page.getByRole('link', { name: 'See what we do' }).click();
  await expect(page).toHaveURL(/\/#agents$/);
  await expectScene(page, 'agents');
});

test('many scene changes in a short time cause no error', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/enhanced/);
  // WebKit allows 100 history calls in 10 s
  await page.evaluate(async () => {
    const height = document.querySelector<HTMLElement>('[data-stage]')!.offsetHeight;
    for (let i = 0; i < 150; i++) {
      window.scrollTo(0, (i % 2 ? 2 : 3) * height);
      await new Promise((done) => requestAnimationFrame(done));
      await new Promise((done) => requestAnimationFrame(done));
    }
  });
  await scrollToScene(page, 4);
  await expectScene(page, 'advisory');
});
