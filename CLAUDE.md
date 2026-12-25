# FSM website: guide for agents

Public site of FSM Engineering Advisory Labs: <https://fsmeng.eu>. Astro static output, TypeScript strict, `three` for the particles. No React, no CMS, no backend.

## Read first

| File | Content |
|---|---|
| `BRIEF.md` | Specification: concept, copy in both languages, limits. It wins over the code. Change both together. |
| `README.md` | Commands, where to change things, security exceptions |
| `docs/deploy.md` | Pipeline, server, domain, tunnel, rollback, troubleshooting |
| GitHub issues | Planned work and open questions |

## Rules

- `main` is protected: branch, pull request, green `checks`, merge. **A merge publishes the site.** Only the owner merges.
- Write to git, GitHub or the server only when the owner asks for it.
- Do not invent facts (clients, numbers, years, awards). Do not use pronouns for the founders. Polish copy uses the present tense. All limits: `BRIEF.md`, "Facts and limits".
- No request to a third-party host, no analytics, no new dependency without a reason. JS limit: 150 kB gzipped for each page; it was 144 kB on 2026-12-25.
- No secrets in the repository. The published image is public: do not put anything private in `public/` or `src/`.

## How it works

1. The HTML is a normal stacked page. It is also the fallback for no JS, reduced motion and small viewports.
2. `public/theme.js` runs in `<head>` and sets `data-theme` before the first paint.
3. `src/lib/scenes.ts` adds `html.enhanced`: one sticky stage, one scene for each viewport of scroll. It sets the active scene, the history state, the language link and the CSS variables that place the particles.
4. `src/lib/particles.ts` loads after the first paint. It morphs one point buffer between the shapes of `src/lib/formations.ts`. Without WebGL the scenes still work.

The scene structure is defined once in `src/content/home.ts` and `about.ts`; `en` and `pl` hold only the text. `typeset.ts` adds non-breaking spaces after one-letter Polish words.

## Traps

- **CSP:** no inline script and no `style` attribute in the HTML. The one inline `<style>` in `Base.astro` has its hash in `nginx.conf`: change both.
- **Colours are plain hex.** `particles.ts` gives the custom properties to `three`, which cannot read `light-dark()` or `oklch()`.
- **`:has()` rules stay in `@supports`** in `tokens.css`. In a shared selector list, a browser without `:has()` drops all colours.
- **The number of scenes is in CSS:** `[data-count='7']` and `[data-count='10']` in `enhanced.css`. A page with another number of scenes needs its own line.
- **Stage size:** `scenes.ts` ignores scroll events while the stage size differs from the last layout. A `ResizeObserver` corrects this. The `resize` event alone was not enough in WebKit.
- **Header at 320 px** must stay on one row, because the scene padding uses the fixed `--header`.
- **nginx:** all `add_header` lines are in the `server` block. A `location` with its own `add_header` drops them.

## Tests

- `pnpm check`, `pnpm test:unit`, `pnpm test:e2e`. The browser tests build and run the production image on port 4329, so they need Docker. They take about 3 minutes locally and 5 on GitHub.
- `e2e/copy.spec.ts` repeats the copy on purpose. Do not import the content there.
- GitHub runners are slow and draw WebGL in software. Wait for a state, not for a time. Under load, WebKit can drop the event of a scripted scroll, and Chromium can drop a synthetic key. Repeat the action until the page answers, as in `smoke.spec.ts` and `navigation.spec.ts`.
- To reproduce a failure of the runner, use the image `mcr.microsoft.com/playwright` with `--cpus 4`.
- After a visual change, look at screenshots of each changed scene: both themes, both languages, 1440x900 and 320x568.

## Decisions

| Decision | Reason |
|---|---|
| The server pulls the image; GitHub does not log in to the server | No server credential in GitHub. Write access to `main` can change the site, but it does not give access to the host. |
| `compose.yaml` and `deploy/` are installed by hand | Otherwise write access to `main` equals root on the server |
| Cloudflare Tunnel, no TSDProxy | No open port. The tunnel finds the container by name, which survives a new container. |
| No redirect by browser language | The reader chooses; each language has its own URLs |
| The theme follows the system until the reader chooses | No surprise on the first visit |
| `nginx` in the image, not a Node server | Static files, small surface, strict headers |
