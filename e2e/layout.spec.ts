import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { brokenWords, expectScene, headerWraps, outside, pages, scrollToScene, settled, test } from './helpers';

const sizes = [
  [320, 568], [320, 480], [375, 667], [768, 1024], [900, 480], [1024, 768], [1440, 900], [844, 390],
] as const;

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const { path, scenes } of pages) {
  for (const [width, height] of sizes) {
    test(`${path} fits ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      expect(await noSideScroll(page)).toBe(0);
      if (height < 480) {
        await expect(page.locator('html')).not.toHaveClass(/enhanced/);
        for (const { id } of scenes) await expect(page.locator(`#${id}`)).toBeVisible();
        expect(await brokenWords(page)).toEqual([]);
        return;
      }
      for (const [i, { id }] of scenes.entries()) {
        await scrollToScene(page, i);
        await expectScene(page, id);
        await settled(page);
        expect(await outside(page), id).toEqual([]);
        expect(await brokenWords(page), id).toEqual([]);
        expect(await headerWraps(page), id).toBe(false);
      }
    });
  }

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${path}, ${colorScheme}: axe finds nothing in any scene`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      for (const [i, { id }] of scenes.entries()) {
        await scrollToScene(page, i);
        await expectScene(page, id);
        await settled(page);
        expect((await new AxeBuilder({ page }).analyze()).violations, id).toEqual([]);
        expect(await outside(page), id).toEqual([]);
      }
    });

    // axe needs JavaScript, so it checks the stacked page under reduced motion only.
    test(`${path}, ${colorScheme}: axe finds nothing on the stacked page`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme });
      await page.goto(path);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  }

  for (const [name, options] of [
    ['reduced motion', { reducedMotion: 'reduce' }],
    ['no JavaScript', { javaScriptEnabled: false }],
  ] as const) {
    test.describe(name, () => {
      test.use({ contextOptions: 'reducedMotion' in options ? options : {}, javaScriptEnabled: !('javaScriptEnabled' in options) });

      test(`${path} shows all content`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator('html')).not.toHaveClass(/enhanced/);
        await expect(page.locator('[inert]')).toHaveCount(0);
        await expect(page.locator('[data-scene-nav]')).toBeHidden();
        for (const scene of scenes) {
          const section = page.locator(`#${scene.id}`);
          if (scene.text) await expect(section.getByText(scene.text, { exact: true })).toBeVisible();
          if (!scene.hiddenHeading) await expect(section.getByRole('heading', { name: scene.heading })).toBeVisible();
          for (const item of scene.list ?? []) await expect(section.getByText(item.detail)).toBeVisible();
          for (const tag of scene.tags ?? []) await expect(section.getByText(tag, { exact: true })).toBeVisible();
          if (scene.link) await expect(section.getByRole('link', { name: scene.link.label })).toBeVisible();
          if (scene.formation === 'mark') await expect(section.locator('.scene__mark')).toBeVisible();
        }
        expect(await noSideScroll(page)).toBe(0);
      });
    });
  }
}

// The default font size of the browser, not a style of the page: it also changes what `em` means in media queries.
const fontCases = [
  ...[[320, 568], [375, 667], [1440, 900]].flatMap(([w, h]) => [18, 20, 24, 32].map((font) => [w!, h!, font] as const)),
  [320, 800, 24], [480, 800, 24], [360, 800, 20], [360, 800, 24], [390, 844, 24], [1024, 768, 24],
] as const;
for (const { path, scenes } of pages) {
  for (const [width, height, font] of fontCases) {
    test(`${path}: default font ${font}px at ${width}x${height} leaves no text out of reach`, async ({ page }) => {
      const session = await page.context().newCDPSession(page);
      await session.send('Page.enable');
      await session.send('Page.setFontSizes', { fontSizes: { standard: font, fixed: 13 } });
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await expect(page.locator('html')).toHaveClass(/enhanced|stacked/);
      if (!(await page.locator('html.enhanced').count())) {
        expect(await noSideScroll(page)).toBe(0);
        await expect(page.locator('[inert]')).toHaveCount(0);
        // at 32px single words are wider than a phone
        if (font <= 24) expect(await brokenWords(page)).toEqual([]);
        return;
      }
      for (const [i, { id }] of scenes.entries()) {
        await scrollToScene(page, i);
        await expectScene(page, id);
        await settled(page);
        expect(await outside(page), id).toEqual([]);
        expect(await headerWraps(page), id).toBe(false);
      }
    });
  }
}

test('a stage size that changes without a window resize does not stop the scenes', async ({ page }) => {
  await page.goto('/');
  await expectScene(page, 'intro');
  await page.locator('[data-stage]').evaluate((stage) => (stage.style.height = '600px'));
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await scrollToScene(page, 3);
  await expectScene(page, 'software');
});
