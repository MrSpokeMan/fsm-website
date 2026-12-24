import { defineConfig, devices } from '@playwright/test';

const port = 4329;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 90_000,
  reporter: 'list',
  use: { baseURL: `http://127.0.0.1:${port}` },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'], testMatch: 'smoke.spec.ts' },
    { name: 'webkit', use: devices['Desktop Safari'], testMatch: 'smoke.spec.ts' },
  ],
  // The production image: the tests run behind the real nginx.conf, with its CSP. Needs Docker.
  webServer: {
    command:
      'docker rm -f fsm-e2e >/dev/null 2>&1; docker build -q -t fsm-site:e2e . && ' +
      `exec docker run --rm --name fsm-e2e -p 127.0.0.1:${port}:8080 fsm-site:e2e`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    timeout: 300_000,
  },
});
