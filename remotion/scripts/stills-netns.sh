#!/bin/bash
# Render stills inside a private user+network namespace: the egress gateway
# accepts TCP to the cell's external IP on every port, so Remotion's port probe
# thinks ports 3000-3100 are all taken. In a fresh netns only loopback exists
# (brought up via the user namespace's CAP_NET_ADMIN), the probe passes, and
# the bundle is served on 127.0.0.1 (no outside network needed at render time).
# Usage: scripts/stills-netns.sh <bundleDir> <outPrefix> <frames> [scale] [compId]
set -e
BUNDLE="$1"; PREFIX="$2"; FRAMES="$3"; SCALE="${4:-0.5}"; COMP="${5:-GimliShort}"
export TEMP=/home/hatch/workspace/gimli-glider-short/remotion/tmp/remotion-tmp TMP=/home/hatch/workspace/gimli-glider-short/remotion/tmp/remotion-tmp REMOTION_TMP=/home/hatch/workspace/gimli-glider-short/remotion/tmp/remotion-tmp
unshare -U -n --map-root-user bash -c '
ip link set lo up
python3 -m http.server 8931 --bind 127.0.0.1 --directory "$0" >/tmp/http8931.log 2>&1 &
SRV=$!
sleep 1
SERVE_URL=http://127.0.0.1:8931 node scripts/render-stills-http.mjs "$1" "$2" "$3" "$4"
kill $SRV
' "$BUNDLE" "$PREFIX" "$FRAMES" "$SCALE" "$COMP"
