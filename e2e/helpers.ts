import { expect, test as base, type Page } from '@playwright/test';
import { about } from '../src/content/about';
import { home } from '../src/content/home';

export const pages = [
  { path: '/', scenes: home.scenes },
  { path: '/about', scenes: about.scenes },
];

/** Every test also fails on a console error, a page error or a console warning from the CSP. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page, browserName }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        const text = message.text();
        if (message.type() === 'error' || text.includes('Content Security Policy')) errors.push(text);
      });
      await use(errors);
      // Headless Firefox reports this after some page changes, although `pagereveal` had a transition.
      // Not checked in a headed Firefox.
      const headlessFirefox = (text: string) =>
        browserName === 'firefox' && text.includes('Skipped ViewTransition due to document being hidden');
      expect(errors.filter((text) => !headlessFirefox(text))).toEqual([]);
    },
    { auto: true },
  ],
});

/** Resolves when the scene is the active one and no other scene is. */
export async function expectScene(page: Page, id: string) {
  await expect(page.locator('[data-scene][data-active]')).toHaveAttribute('id', id);
  await expect(page.locator('[data-scene]:not([inert])')).toHaveCount(1);
  await expect(page.locator('[data-scene-nav] a[aria-current]')).toHaveAttribute('href', `#${id}`);
}

export async function scrollToScene(page: Page, progress: number) {
  await page.evaluate((p) => window.scrollTo(0, p * document.querySelector<HTMLElement>('[data-stage]')!.offsetHeight), progress);
}

/** Waits for CSS transitions to end. */
export async function settled(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
}

/** Text boxes of the active scene that leave the free area between header, nav and viewport edges. */
export function outside(page: Page) {
  return page.evaluate(() => {
    const nav = document.querySelector('[data-scene-nav]')!.getBoundingClientRect();
    const header = document.querySelector('.site-header')!.getBoundingClientRect();
    const wide = innerWidth >= 900;
    const bottom = wide ? innerHeight : nav.top;
    const right = wide ? nav.left : innerWidth;
    const parts = document.querySelectorAll('[data-active] :is(h1, h2, p, a, dt, dd, li):not(.visually-hidden)');
    return [...parts].flatMap((el) =>
      [...el.getClientRects()]
        .filter((r) => r.top < header.bottom - 1 || r.bottom > bottom + 1 || r.left < -1 || r.right > right + 1 ||
          (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0))
        .map((r) => `${el.textContent?.trim().slice(0, 30)} [${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0}]`),
    );
  });
}
