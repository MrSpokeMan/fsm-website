import { defineConfig } from 'astro/config';

// CSP: nothing inline. Styles and scripts are always emitted as files.
export default defineConfig({
  site: 'https://fsmeng.eu',
  output: 'static',
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});
