import { expect } from '@playwright/test';
import { expectScene, test } from './helpers';

test('the CSP allows exactly the inline style, and nothing else inline', async ({ request }) => {
  for (const path of ['/', '/about', '/pl/', '/pl/about']) {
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

test('each page names its own public URL and both languages, and these URLs do not redirect', async ({ request }) => {
  const site = 'https://fsmeng.eu';
  for (const [path, en, pl] of [
    ['/', '/', '/pl/'], ['/pl/', '/', '/pl/'], ['/about', '/about', '/pl/about'], ['/pl/about', '/about', '/pl/about'],
  ] as const) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<link rel="canonical" href="${site}${path}">`);
    expect(html).toContain(`<meta property="og:url" content="${site}${path}">`);
    for (const [lang, target] of [['en', en], ['pl', pl], ['x-default', en]] as const) {
      expect(html).toContain(`<link rel="alternate" hreflang="${lang}" href="${site}${target}">`);
    }
  }
});

test('each page has a social preview image with an absolute URL and the declared size', async ({ request }) => {
  for (const path of ['/', '/about', '/pl/', '/pl/about']) {
    const html = await (await request.get(path)).text();
    const meta = (name: string) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)">`))?.[1];
    expect(meta('twitter:card'), path).toBe('summary_large_image');
    expect(meta('og:image:alt'), path).toBe('FSM Engineering Advisory Labs');
    const url = new URL(meta('og:image')!);
    expect(url.origin, path).toBe('https://fsmeng.eu');
    // the same file from the image under test, not from the public site
    const image = await request.get(url.pathname);
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toBe('image/png');
    // a PNG keeps its width and height at bytes 16 and 20
    const png = await image.body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)].map(String)).toEqual([meta('og:image:width'), meta('og:image:height')]);
  }
});
