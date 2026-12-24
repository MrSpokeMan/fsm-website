import { expect } from '@playwright/test';
import { expectScene, test } from './helpers';

test('the CSP allows exactly the inline style, and nothing else inline', async ({ request }) => {
  for (const path of ['/', '/about']) {
    const response = await request.get(path);
    const csp = response.headers()['content-security-policy']!;
    const html = await response.text();
    const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]!);
    expect(styles).toHaveLength(1);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(styles[0]!));
    const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
    expect(csp).toContain(`style-src 'self' 'sha256-${hash}'`);
    expect(csp).toContain("script-src 'self';");
    expect(csp).not.toContain('unsafe');
  }
});

test('only files that exist are cached for ever', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const asset = html.match(/\/_astro\/[^"]+\.js/)![0];
  expect((await request.get(asset)).headers()['cache-control']).toContain('immutable');
  const missing = await request.get('/_astro/missing.js');
  expect(missing.status()).toBe(404);
  expect(missing.headers()['cache-control']).toBe('no-cache');
});

test('a page change uses a view transition, also right after load', async ({ page }) => {
  await page.addInitScript(() => {
    window.addEventListener('pagereveal', (event) => {
      document.documentElement.dataset.transition = String(!!(event as PageRevealEvent).viewTransition);
    });
  });
  // the race was lost now and then: try several times
  for (let i = 0; i < 12; i++) {
    await page.goto('/about#next');
    await expectScene(page, 'next');
    await page.getByRole('link', { name: 'See what we do' }).click();
    await expectScene(page, 'agents');
    await expect(page.locator('html')).toHaveAttribute('data-transition', 'true');
  }
});
