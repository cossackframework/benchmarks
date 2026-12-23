#!/bin/sh
# Runs a command in a network of its own, with only 127.0.0.1 in it. Nothing reaches the internet, no port is taken, and a
# closed port refuses at once (WSL with mirrored networking lets it hang, which breaks a cold start test).
exec unshare --user --map-current-user --keep-caps --net sh -c 'ip link set lo up && exec "$@"' sh "$@"
