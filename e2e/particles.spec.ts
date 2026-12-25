import { expect, type Page } from '@playwright/test';
import { expectScene, scrollToScene, test } from './helpers';

/** True when hiding the canvas changes the picture: something is drawn on it. */
async function draws(page: Page) {
  const canvas = page.locator('[data-particles]');
  const shown = await page.screenshot();
  await canvas.evaluate((el) => (el.style.visibility = 'hidden'));
  const hidden = await page.screenshot();
  await canvas.evaluate((el) => (el.style.visibility = ''));
  return !shown.equals(hidden);
}

const LIGHT = { paper: 'rgb(241, 241, 239)', ink: '#0a0a0a', inkRgb: 'rgb(10, 10, 10)' };
const DARK = { paper: 'rgb(10, 10, 10)', ink: '#f1f1ef', inkRgb: 'rgb(241, 241, 239)' };

for (const [colorScheme, inverted] of [['light', DARK], ['dark', LIGHT]] as const) {
  test(`the canvas draws, also on the inverted scene of the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/particles-ready/);
    await expect.poll(() => draws(page)).toBe(true);
    await scrollToScene(page, 5);
    await expectScene(page, 'engineering');
    await expect(page.locator('html')).toHaveCSS('background-color', inverted.paper);
    await expect(page.locator('.site-header')).toHaveCSS('color', inverted.inkRgb);
    await expect(page.locator('[data-scene-nav]')).toHaveCSS('color', inverted.inkRgb);
    await expect(page.locator('[data-particles]')).toHaveCSS('--particle-ink', inverted.ink);
    await expect.poll(() => draws(page)).toBe(true);
  });
}

test('the theme button changes the colour of the drawn particles', async ({ page }) => {
  await page.goto('/#fsm');
  await expect(page.locator('html')).toHaveClass(/particles-ready/);
  // the box of the formation; the text lies below it
  const box = await page.locator('[data-particles]').evaluate((canvas) => ({
    x: parseFloat(canvas.style.getPropertyValue('--focus-x')) * canvas.clientWidth - 150,
    y: parseFloat(canvas.style.getPropertyValue('--focus-y')) * canvas.clientHeight - 60,
  }));
  /** Share of the pixels in the box that have a red channel in the range. Paper and blue are outside both. */
  const share = async (from: number, to: number) => {
    const png = await page.screenshot({ clip: { ...box, width: 300, height: 120 } });
    return page.evaluate(async ([data, low, high]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = document.createElement('canvas').getContext('2d')!;
      [context.canvas.width, context.canvas.height] = [image.width, image.height];
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      let marked = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i]! >= low && pixels[i]! <= high) marked++;
      return marked / (pixels.length / 4);
    }, [png.toString('base64'), from, to] as const);
  };
  const black = () => share(0, 30);
  await expect.poll(black).toBeGreaterThan(0.1);
  await page.getByRole('button', { name: 'Dark theme' }).click();
  // on black paper, the light pixels are the particles
  await expect.poll(() => share(200, 255)).toBeGreaterThan(0.1);
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect.poll(black).toBeGreaterThan(0.1);
});

test('without WebGL the scenes work and the static mark shows', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/#fsm');
  await expectScene(page, 'fsm');
  await expect(page.locator('#fsm .scene__mark')).toBeVisible();
  await expect(page.locator('html')).not.toHaveClass(/particles-ready/);
  await scrollToScene(page, 2);
  await expectScene(page, 'agents');
});

/** The canvas alone as a coarse map of ink, after it stopped changing shape. */
async function picture(page: Page) {
  const take = async () => {
    const png = await page.screenshot();
    return page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [48, 30];
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(image, 0, 0, 48, 30);
      return [...context.getImageData(0, 0, 48, 30).data].filter((_, i) => i % 4 === 0);
    }, png.toString('base64'));
  };
  const text = page.locator('.site-header, [data-scene-nav], .scene__body');
  await text.evaluateAll((all) => all.forEach((el) => (el.style.opacity = '0')));
  let last = await take();
  await expect
    .poll(async () => {
      const next = await take();
      const moved = difference(last, next);
      last = next;
      return moved;
    }, { intervals: [400], timeout: 20_000 }) // software rendering on a CI runner is slow
    .toBeLessThan(STILL);
  await text.evaluateAll((all) => all.forEach((el) => (el.style.opacity = '')));
  return last;
}

/** Mean difference of two maps, in grey levels. */
const difference = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]!), 0) / a.length;
/** Idle movement stays below this, also at a low frame rate (0.64 on a CI runner); another shape is far above it. */
const STILL = 1;
const OTHER = 2;

test('progress changes the drawing', async ({ page }) => {
  await page.goto('/#agents');
  await expect(page.locator('html')).toHaveClass(/particles-ready/);
  const rest = await picture(page);
  await scrollToScene(page, 2.45); // the same scene and layout, half way through the morph
  await expectScene(page, 'agents');
  expect(difference(rest, await picture(page))).toBeGreaterThan(OTHER);
});

test('scenes with the same layout show different formations', async ({ page }) => {
  await page.goto('/#agents');
  await expect(page.locator('html')).toHaveClass(/particles-ready/);
  const maps = [await picture(page)];
  for (const i of [4, 6]) {
    await scrollToScene(page, i);
    maps.push(await picture(page));
  }
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) {
    expect(difference(maps[a]!, maps[b]!)).toBeGreaterThan(OTHER);
  }
});

test('a lost context that is restored after a mode change draws again', async ({ page }) => {
  await page.goto('/#agents');
  const html = page.locator('html');
  await expect(html).toHaveClass(/particles-ready/);
  const lose = await page.evaluateHandle(() =>
    document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!);
  await lose.evaluate((extension) => extension.loseContext());
  await expect(html).not.toHaveClass(/particles-ready/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(html).not.toHaveClass(/enhanced/);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(html).toHaveClass(/enhanced/);
  await lose.evaluate((extension) => extension.restoreContext());
  await expect(html).toHaveClass(/particles-ready/);
  await expect.poll(() => draws(page)).toBe(true);
});

test('a resting mouse does not raise the frame rate', async ({ page }) => {
  await page.addInitScript(() => {
    const prototype = WebGL2RenderingContext.prototype;
    const original = prototype.drawArrays;
    prototype.drawArrays = function (...args) {
      (window as unknown as { draws: number }).draws++;
      original.apply(this, args);
    };
    (window as unknown as { draws: number }).draws = 0;
  });
  await page.goto('/#software');
  await expect(page.locator('html')).toHaveClass(/particles-ready/);
  await page.mouse.move(400, 300);
  const rate = () =>
    page.evaluate(async () => {
      const counter = window as unknown as { draws: number };
      const [from, start] = [counter.draws, performance.now()];
      await new Promise((done) => setTimeout(done, 1000));
      return (counter.draws - from) / ((performance.now() - start) / 1000);
    });
  // the point cloud is one drawArrays call for each frame
  await expect.poll(rate, { timeout: 15_000 }).toBeLessThan(36);
  expect(await rate()).toBeGreaterThan(0);
});

test('points part under the pointer and return', async ({ page }) => {
  await page.goto('/#fsm');
  await expect(page.locator('html')).toHaveClass(/particles-ready/);
  // the centre of the formation, which is on the S
  const centre = await page.locator('[data-particles]').evaluate((canvas) => ({
    x: parseFloat(canvas.style.getPropertyValue('--focus-x')) * canvas.clientWidth,
    y: parseFloat(canvas.style.getPropertyValue('--focus-y')) * canvas.clientHeight,
  }));
  const clip = { x: centre.x - 30, y: centre.y - 30, width: 60, height: 60 };
  /** Share of the square that is not paper. */
  const ink = async () => {
    const png = await page.screenshot({ clip });
    return page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = document.createElement('canvas').getContext('2d')!;
      [context.canvas.width, context.canvas.height] = [image.width, image.height];
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      let marked = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i]! < 200) marked++;
      return marked / (pixels.length / 4);
    }, png.toString('base64'));
  };
  await expect.poll(ink).toBeGreaterThan(0.2);
  const before = await ink();
  await page.mouse.move(centre.x, centre.y, { steps: 4 });
  await expect.poll(ink).toBeLessThan(before * 0.4);
  await page.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent('pointerleave')));
  await expect.poll(ink).toBeGreaterThan(before * 0.8);
});
