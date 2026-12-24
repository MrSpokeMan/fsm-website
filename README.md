# FSM Engineering Advisory Labs site

Static site built with Astro. Two pages: `/` and `/about`.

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

- Copy: `src/content/home.ts` and `src/content/about.ts`.
- Contact link: `contactHref` in `src/config.ts`. While it is empty, no contact button is shown.

## Run with Docker

The image builds the site in a Node stage and serves `dist/` with unprivileged nginx on port 8080.

```sh
docker compose up -d --build   # build and start
docker compose ps              # status and health
docker compose logs -f web     # logs
docker compose down            # stop and remove the container
```

The port is bound to `127.0.0.1:8080` only. Nothing outside the host can reach it directly.

Check the response headers:

```sh
curl -sI http://127.0.0.1:8080/ | grep -iE 'content-security|cache-control|x-content|referrer|permissions'
```

## Copy to the server

Without git, use `rsync` over SSH. Run it in the project folder. Replace `<user>`, `<server>` and `<path>`.

```sh
rsync -az --delete \
  --exclude node_modules --exclude dist --exclude .astro \
  --exclude test-results --exclude playwright-report \
  ./ <user>@<server>:<path>/company-site/
```

`--delete` removes files in the target folder that are not in the source. Use a folder that holds only this project.

Then, on the server:

```sh
cd <path>/company-site && docker compose up -d --build
```

## If port 8080 is in use

Check on the server:

```sh
ss -ltnp | grep ':8080'
```

No output means that the port is free. Otherwise, in the local project folder, change only the left port in `ports` in `compose.yaml`, for example `"127.0.0.1:8090:8080"`. Then use the same number (`8090`) in the `curl` check and in the `tailscale funnel` command. Then run the `rsync` command and `docker compose up -d --build` again. An edit that you make only on the server is lost at the next `rsync`.

## Publish with Tailscale Funnel

Run these on the server. Do not run `serve` or `funnel` commands without checking the current state first.

1. Check the current serve config. Port 443 may already be used by another serve config:

   ```sh
   tailscale serve status
   ```

   If port 443 is in use, stop and talk to the owner of that config before you continue.

2. Start Funnel for the local port:

   ```sh
   tailscale funnel --bg 8080
   ```

3. Check the status and the public URL:

   ```sh
   tailscale funnel status
   ```

4. Turn Funnel off:

   ```sh
   tailscale funnel --https=443 off
   ```

Notes:

- Funnel makes the site public. Anyone with the URL can open it.
- Funnel must be allowed in the tailnet policy file (the `funnel` node attribute). Without it, Funnel does not work.
- Public Funnel ports are 443, 8443 and 10000. Port 443 is used here. The `--bg` flag keeps the config after the command ends.
- Check the syntax with `tailscale funnel --help` on the server if the CLI changed.
- HSTS is not set in this image. Set it at the final domain, where HTTPS ends.

## Security exceptions

`pnpm audit`, 2026-12-24. Both packages come in through `astro > svgo > css-select`. They run only at build time on files in this repository; they are not in `dist/` or in the runtime image. A fixed version needs `css-select` 7, and `svgo` 4.1.0 (the latest) requires `css-select` 6. No override is set.

| Package | Severity | Reason | Review date |
|---|---|---|---|
| domutils 3.2.2 (fixed in 4.1.0) | High: GHSA-42h4-gpjh-8xhf, GHSA-67qx-9g9r-35qr. Moderate: 4 more | No compatible release | 2027-01-23 |
| css-what 7.0.0 (fixed in 8.1.0) | Moderate: 3 | No compatible release | 2027-03-24 |

## To fill in

- Contact address or form for `contactHref`.
- Facts about Sławomir Mirski: industries, type of projects, years.
- Permission to publish the project descriptions (Filip Mirski's professional experience).
- Domain, `og:url` and `og:image`.
- Privacy notice, only if a contact form or analytics is added.
