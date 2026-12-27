#!/bin/sh
# Runs fsm-deploy.sh with local images, so the pull does nothing. Needs Docker.
# Usage: sh deploy/fsm-deploy.test.sh
set -eu

for tag in last-good failed; do
  if docker image inspect "fsm-site:$tag" >/dev/null 2>&1; then
    echo "fsm-site:$tag exists. This test replaces it, so remove it first." >&2
    exit 1
  fi
done

here=$(cd "$(dirname "$0")" && pwd)
dir=$(mktemp -d)
export COMPOSE_PROJECT_NAME=fsm-deploy-test
image=fsm-deploy-test:main

cleanup() {
  (cd "$dir" && docker compose down --timeout 1) >/dev/null 2>&1 || true
  docker image rm -f fsm-site:last-good fsm-site:failed "$image" >/dev/null 2>&1 || true
  rm -rf "$dir"
}
trap cleanup EXIT

cp "$here/../compose.yaml" "$dir/"
echo "FSM_IMAGE=$image" > "$dir/.env"
cat > "$dir/compose.override.yaml" <<'YAML'
services:
  web:
    pull_policy: never
    ports: !override []
    stop_grace_period: 1s
    healthcheck:
      interval: 1s
networks:
  proxy: !override {}
YAML

# publish <version> <command>
publish() {
  printf 'FROM busybox:1.37\nLABEL org.opencontainers.image.source=https://github.com/MrSpokeMan/fsm-website\nRUN mkdir /www && echo %s > /www/index.html\nCMD %s\n' "$1" "$2" |
    docker build -q -t "$image" - >/dev/null
}
deploy() { (cd "$dir" && sh "$here/fsm-deploy.sh") > "$dir/log" 2>&1; }
container() { (cd "$dir" && docker compose ps -q web); }
fail() { echo "FAIL: $1" >&2; cat "$dir/log" >&2; exit 1; }
expect_live() {
  live=$(docker exec "$(container)" wget -qO- http://127.0.0.1:8080/) || fail "$2: no answer"
  [ "$live" = "$1" ] || fail "$2: $live is live, not $1"
  echo "ok: $2"
}

# A docker that records each prune. The prune fails while the file prune-fails exists.
mkdir "$dir/spy"
cat > "$dir/spy/docker" <<SH
#!/bin/sh
case "\$*" in "image prune "*)
  echo prune >> "$dir/prunes"
  if [ -e "$dir/prune-fails" ]; then exit 1; fi ;;
esac
exec "$(command -v docker)" "\$@"
SH
chmod +x "$dir/spy/docker"
spied_deploy() { : > "$dir/prunes"; (PATH="$dir/spy:$PATH"; deploy); }
expect_prunes() {
  count=$(grep -c . "$dir/prunes" || true)
  [ "$count" = "$1" ] || fail "$2: $count prunes, not $1"
  echo "ok: $2"
}
expect_last_good() {
  [ "$(docker image inspect --format '{{.Id}}' fsm-site:last-good)" = "$(docker image inspect --format '{{.Id}}' "$image")" ] ||
    fail "$1"
  echo "ok: $1"
}

SERVE='["httpd", "-f", "-p", "8080", "-h", "/www"]'

publish bad0 '["false"]'
if deploy; then fail "a first image that does not start must fail"; fi
echo "ok: the first image fails and there is nothing to go back to"

publish v1 "$SERVE"
deploy || fail "v1 must deploy"
expect_live v1 "a healthy image is live"

# A docker that cannot read the ID of the new image.
mkdir "$dir/bin"
cat > "$dir/bin/docker" <<SH
#!/bin/sh
case "\$*" in "image inspect "*" $image") exit 1 ;; esac
exec "$(command -v docker)" "\$@"
SH
chmod +x "$dir/bin/docker"
if (PATH="$dir/bin:$PATH"; deploy); then fail "an unreadable image ID must fail"; fi
expect_live v1 "an unreadable image ID stops the run"

publish bad1 '["false"]'
if deploy; then fail "a rollback must exit with an error"; fi
expect_live v1 "an image that exits is rolled back"

before=$(container)
deploy || fail "the next run must pass"
grep -q '^Skip ' "$dir/log" || fail "the failed image must be skipped"
[ "$before" = "$(container)" ] || fail "the next run must not replace the container"
expect_live v1 "the failed image is not tried again"

publish bad2 '["sleep", "600"]'
if deploy; then fail "an unhealthy image must fail"; fi
expect_live v1 "an image that runs but does not answer is rolled back"

publish v2 "$SERVE"
deploy || fail "v2 must deploy"
expect_live v2 "the next healthy image is live"

publish v3 "$SERVE"
spied_deploy || fail "v3 must deploy"
expect_live v3 "a new image is live"
expect_last_good "a new image becomes last-good"
expect_prunes 1 "a new image prunes once"

spied_deploy || fail "a run without a new image must pass"
expect_live v3 "a run without a new image changes nothing"
expect_prunes 0 "a run without a new image does not prune"

publish v4 "$SERVE"
touch "$dir/prune-fails"
spied_deploy || fail "a failed prune must not fail the run"
expect_live v4 "a failed prune leaves the new image live"
expect_last_good "a failed prune keeps the new last-good"
expect_prunes 1 "a failed prune is not repeated in the same run"
