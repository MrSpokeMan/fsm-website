#!/bin/sh
# Installed to /opt/fsm/. Runs as root in /opt/fsm, started by fsm-deploy.service. See docs/deploy.md.
# The state is in two local image tags. A tag also protects its image from the prune below.
set -eu

GOOD=fsm-site:last-good
FAILED=fsm-site:failed

image_id() { docker image inspect --format '{{.Id}}' "$1" 2>/dev/null || true; }
# The variable has priority over FSM_IMAGE in .env.
start() { FSM_IMAGE=$1 docker compose up -d --no-build --wait --wait-timeout 120; }

docker compose pull --quiet
image=$(docker compose config --images)
# Not image_id: an empty ID would be equal to a missing FAILED tag.
new=$(docker image inspect --format '{{.Id}}' "$image")
good=$(image_id "$GOOD")

if [ -n "$good" ] && [ "$new" = "$(image_id "$FAILED")" ]; then
  echo "Skip $new: it did not start before. The last healthy image stays."
  start "$GOOD"
  exit
fi

if start "$image"; then
  if [ "$new" != "$good" ]; then
    docker tag "$image" "$GOOD"
    # Removes only old images of this site. Only after a new version: a prune can break
    # an image pull of another project on this server.
    docker image prune --force --filter label=org.opencontainers.image.source=https://github.com/MrSpokeMan/fsm-website ||
      echo "Prune failed. The next new version tries again." >&2
  fi
  exit
fi

docker compose logs --tail 50 || true
if [ -z "$good" ] || [ "$new" = "$good" ]; then
  echo "$new did not start, and there is no other image to go back to." >&2
  exit 1
fi

echo "$new did not start. Go back to $good." >&2
start "$GOOD"
# Only now: if the last healthy image also fails, the server is the problem and the next run tries again.
docker tag "$image" "$FAILED"
exit 1
