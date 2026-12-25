// Classic blocking script in <head>: the theme is set before the first paint.
(() => {
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  let chosen = null; // kept here too: the button works when storage does not
  let unsaved = false; // the write failed: the stored value is older than `chosen`

  const load = () => {
    try {
      const stored = localStorage.getItem('theme');
      if (!unsaved && (stored === 'light' || stored === 'dark')) chosen = stored;
    } catch (error) {
      console.info('Theme not read:', error);
    }
  };

  const apply = () => {
    const theme = chosen ?? (system.matches ? 'dark' : 'light');
    root.dataset.theme = theme;
    // the two --paper values of tokens.css
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0a0a0a' : '#f1f1ef');
    document.querySelector('[data-theme-toggle]')?.setAttribute('aria-pressed', String(theme === 'dark'));
  };

  load();
  apply();
  system.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', apply); // the button exists now
  // back-forward cache: another page can have changed the choice
  window.addEventListener('pageshow', () => {
    load();
    apply();
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-theme-toggle]')) return;
    chosen = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('theme', chosen);
      unsaved = false;
    } catch (error) {
      unsaved = true;
      console.info('Theme not stored:', error);
    }
    apply();
  });
})();
