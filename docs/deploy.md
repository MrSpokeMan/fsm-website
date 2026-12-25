# Automatic deploy

Every merge to `main` goes live without a command on the server. The setup below was done on 2026-12-25. You need it again only for a new server.

```text
push to main -> GitHub Actions: checks -> image to GHCR
server timer (1 minute) -> docker compose pull -> docker compose up
GitHub Actions -> reads SITE_URL/version.txt until it shows the new commit
```

GitHub has no key, token or network path to the server. The server only downloads a public image.

## Values you need

| Placeholder | Meaning | How to find it |
|---|---|---|
| `<CLONE_DIR>` | Path of the git clone on the server | `pwd` in the clone |
| `<RUNNER>` | `ubuntu-24.04` for `x86_64`, `ubuntu-24.04-arm` for `aarch64` | `uname -m` on the server |
| `<SITE_URL>` | `https://fsmeng.eu` | See "Domain and tunnel" below |

If host port 8070 is in use, change only the left number in `ports` in `compose.yaml`.

The server needs Docker Engine from the Docker apt repository (not snap, not rootless).

Fixed values: image `ghcr.io/mrspokeman/fsm-website`, server directory `/opt/fsm`.

You do not need a server user for the deploy (systemd runs it as root).

## Setup (one time)

### GitHub

1. Repository, Settings, Secrets and variables, Actions, tab **Variables**. Add `DEPLOY_RUNNER` = `<RUNNER>` and `SITE_URL` = `<SITE_URL>`. No secrets.
2. Merge this setup into `main`. The `checks` job must pass. The `deploy` job pushes the image and then **fails after 6 minutes**. This is correct for the first run.
3. Open <https://github.com/users/MrSpokeMan/packages/container/package/fsm-website>, then Package settings, Change visibility, **Public**. You cannot make it private again. The image contains only the public website.

### Server

4. Get the new files and check that the image downloads without a login:

   ```sh
   cd <CLONE_DIR> && git pull
   docker --config "$(mktemp -d)" pull ghcr.io/mrspokeman/fsm-website:main
   ```

5. Install. `/opt/fsm` belongs to root, so a change in the repository cannot change what root runs. The file `/opt/fsm/.env` holds only the image name, no secrets.

   ```sh
   sudo install -d -m 755 /opt/fsm
   sudo install -m 644 compose.yaml /opt/fsm/compose.yaml
   echo 'FSM_IMAGE=ghcr.io/mrspokeman/fsm-website:main' | sudo tee /opt/fsm/.env
   sudo install -m 644 deploy/fsm-deploy.service deploy/fsm-deploy.timer /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemd-analyze verify /etc/systemd/system/fsm-deploy.service
   ```

   The last command must print nothing about `fsm-deploy` or `docker`. If it does, stop here: the old site still runs.

6. Stop the old stack and start the new one. The two use the same port, so the old one must stop first. The site is down for a short time. The container name changes to `fsm-web-1`.

   ```sh
   (cd /opt/fsm && sudo docker compose pull)
   (cd <CLONE_DIR> && docker compose down)
   sudo systemctl start fsm-deploy.service
   sudo systemctl enable --now fsm-deploy.timer
   ```

   In the Cloudflare Tunnel, change the service URL of `fsmeng.eu` to `http://fsm-web-1:8080` now. Until then, `fsmeng.eu` does not work.

   If the new service does not start (`journalctl -u fsm-deploy -n 50`), go back to the old stack:

   ```sh
   sudo systemctl disable --now fsm-deploy.timer
   (cd /opt/fsm && sudo docker compose down)
   (cd <CLONE_DIR> && docker compose up -d)
   ```

   Then set the tunnel's service URL back to the old container name (`docker ps` shows it, for example `company-site-web-1`), with port 8080.

7. In GitHub, open the failed run and select **Re-run failed jobs**. It must pass. Re-run only the newest run: a re-run of an old run publishes the old commit.

## Domain and tunnel

`fsmeng.eu` is registered at Porkbun. Its DNS is at Cloudflare (Free plan). HTTPS ends at Cloudflare.

- `cloudflared` runs on the server in its own compose project, in the Docker network `tsd-network`. Its token stays on the server. The tunnel has one public route: `fsmeng.eu` to `http://fsm-web-1:8080`. Never add a wildcard route.
- `localhost` does not work as the service URL: inside the `cloudflared` container it is that container.
- `www.fsmeng.eu` redirects to `fsmeng.eu` with a Redirect Rule. It must stay above the wildcard rule.
- The zone has a wildcard DNS record and a wildcard Redirect Rule for private services of the owner. They are not part of this site. A new public subdomain needs an exception there, or the rule takes its traffic.
- Always Use HTTPS is on. Keep Rocket Loader, Email Address Obfuscation and Web Analytics off: they inject scripts that the CSP blocks. Keep Bot Fight Mode off: it can block the `deploy` job, which reads `/version.txt`.
- **Do not add TSDProxy labels to this service.** Each deploy replaces the container, and a proxy that keeps the old container IP can then point to the wrong container.
- HSTS is not set. Set it in Cloudflare, not in nginx.

| Symptom | Check |
|---|---|
| 502 | Is `fsm-web-1` healthy? Does the service URL have this name and port 8080? |
| 530 | Is `cloudflared` running? Does the DNS record of `fsmeng.eu` point to the tunnel? |
| Works on mobile data, not at home | The router keeps old DNS data. Compare `dig fsmeng.eu` with `dig fsmeng.eu @1.1.1.1`. |

## Daily use

Merge a pull request to `main`. A green `deploy` job means the site serves that commit.

```sh
curl <SITE_URL>/version.txt          # commit that is live
systemctl list-timers fsm-deploy.timer   # next check
journalctl -u fsm-deploy -n 50       # deploy log
```

## Rollback

Normal way: revert the bad commit on `main`. It deploys like any other commit.

Fast way, on the server (`<SHA>` is the full 40-character commit SHA of a good deploy):

```sh
echo 'FSM_IMAGE=ghcr.io/mrspokeman/fsm-website:sha-<SHA>' | sudo tee /opt/fsm/.env
sudo systemctl start fsm-deploy.service
```

The server stays on that version, and new `deploy` jobs fail until you set the tag back to `main`. Do not re-run an old `deploy` job: it moves the `main` tag back to the old commit.

## Changes to compose.yaml or to the systemd files

These are **not** deployed automatically, on purpose. If the server applied them from the repository, everyone who can push to `main` would be root on the server. After such a change, read the diff, then do `git pull` and step 5 again, and run `sudo systemctl start fsm-deploy.service`. If the server is pinned to a `sha-` tag, skip the `.env` line of step 5: it sets the tag back to `main`.

## Troubleshooting

| Symptom | Check |
|---|---|
| `deploy` job does not start | Is `DEPLOY_RUNNER` set? |
| Job times out, `journalctl` shows `denied` or `unauthorized` | Is the package public? |
| Job times out, `journalctl` shows `exec format error` | `DEPLOY_RUNNER` does not match `uname -m` |
| Job times out, no error on the server | Is the timer enabled? Is the server pinned to a `sha-` tag? Is `SITE_URL` correct? |
| Container unhealthy | `cd /opt/fsm && sudo docker compose logs --tail 50`, then roll back |

There is no automatic rollback: a new image that does not start leaves the site down until you roll back. In a pull request that changes the site or its tests, the e2e tests run the site behind the same nginx configuration. They do not run for a change of only documentation, `.github/`, `deploy/` or `compose.yaml`, and they do not run again after the merge.
