# FSM Engineering Advisory Labs site

Source of <https://fsmeng.eu>. Static site built with Astro. Two pages in two languages: `/` and `/about` (English), `/pl/` and `/pl/about` (Polish).

## Develop

The pnpm version is pinned in `packageManager` in `package.json`. The Docker build reads it from there.

```sh
pnpm install --frozen-lockfile
pnpm dev        # local dev server
pnpm check      # Astro and TypeScript checks
pnpm build      # writes dist/
pnpm preview    # serves dist/ locally
pnpm test       # unit tests, then browser tests
pnpm test:unit  # vitest
pnpm test:e2e   # Playwright against the production image on port 4329 (needs Docker; run `pnpm exec playwright install` once)
```

## Where to change things

- Copy: `src/content/home.ts` and `src/content/about.ts`. Header and interface names: `src/content/ui.ts`.
- Public domain: `site` in `astro.config.mjs`. It gives the canonical, `og:url` and `hreflang` URLs.
- Contact link: `contactHref` in `src/config.ts`. While it is empty, no contact button is shown.

## Theme and language

- Theme: `public/theme.js` sets `data-theme` on `<html>` before the first paint. The system setting applies until the reader uses the header button; the choice is kept in `localStorage`. The two palettes are in `src/styles/tokens.css`. A scene with `tone: 'invert'` uses the other palette.
- Language: each content file has an `en` and a `pl` block. To change copy, change both, and BRIEF.md and `e2e/copy.spec.ts` with them. `pnpm check` fails if `pl` misses a key. The scene structure (id, formation, layout, order) is defined once, below the two blocks.
- After a copy change run `pnpm test:e2e`: it fails on text that does not fit and on a word that breaks in the middle.

## Run with Docker

The image builds the site in a Node stage and serves `dist/` with unprivileged nginx. The container port is 8080, the host port is 8070.

```sh
docker compose up -d --build   # build and start
docker compose ps              # status and health
docker compose logs -f web     # logs
docker compose down            # stop and remove the container
```

The host port is bound to `127.0.0.1` only. The container joins the external Docker network `tsd-network`. If it does not exist (for example on a development machine), create it first: `docker network create tsd-network`.

Check the response headers:

```sh
curl -sI http://127.0.0.1:8070/ | grep -iE 'content-security|cache-control|x-content|referrer|permissions'
```

## Deploy

A merge to `main` publishes the site: GitHub Actions tests and builds an image, and the server pulls it. `main` accepts only pull requests with a green `checks` job. The pipeline, the server, the domain and the rollback are in [docs/deploy.md](docs/deploy.md).

## Dependency updates

Dependabot opens pull requests each week for npm, GitHub Actions and the Docker base images (`.github/dependabot.yml`). A merge publishes the site, as for any other change. A new major version of the `node` image also needs `node-version` in `.github/workflows/deploy.yml`.

The weekly updates cover only the direct npm dependencies. For the exceptions below, run `pnpm audit` on the review date.

## Security exceptions

`pnpm audit`, 2026-12-25. Both packages come in through `astro > svgo > css-select`. They run only at build time on files in this repository; they are not in `dist/` or in the runtime image. A fixed version needs `css-select` 7, and `svgo` 4.1.0 (the latest) requires `css-select` 6. No override is set.

| Package | Severity | Reason | Review date |
|---|---|---|---|
| domutils 3.2.2 (fixed in 4.1.0) | High: GHSA-42h4-gpjh-8xhf, GHSA-67qx-9g9r-35qr. Moderate: 4 more | No compatible release | 2027-01-23 |
| css-what 7.0.0 (fixed in 8.1.0) | Moderate: 3 | No compatible release | 2027-03-24 |

## Planned work

See the [GitHub issues](https://github.com/MrSpokeMan/fsm-website/issues). Guide for coding agents: [CLAUDE.md](CLAUDE.md).

Add a privacy notice only if a contact form or analytics is added.
