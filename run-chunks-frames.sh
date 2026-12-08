#!/bin/bash
# Resilient local render of GimliShort in 50-frame chunks (resilient_long_renders).
# Each frame is saved as an individual JPEG the moment it renders, so a stop
# loses at most the 10-frame sub-batch in flight — never a whole chunk.
# Usage: run-chunks-frames.sh <bundleDirName>   e.g. run-chunks-frames.sh remotion-webpack-bundle-XXXX
# Launch DURABLY as a service (never setsid/nohup — those are reaped):
#   systemd-run --system --unit=gimli-render --setenv=HOME=/home/hatch \
#     /bin/bash -c 'cd /home/hatch/workspace/gimli-glider-short && exec ./run-chunks-frames.sh <bundle> > out/gimli/chunks/driver1.log 2>&1 < /dev/null'
# A chunk counts as DONE only when its mp4 exists and ffprobe reports the
# right frame count (fixed parsing: digits only — the Vasa ffprobe csv bug
# "195," never matching "195" caused a finished chunk to be re-rendered).
# Progress: out/gimli/chunks/run.log; frames: out/gimli/frames/cNN/
set -u
BUNDLE_NAME="$1"
BUNDLE="/home/hatch/workspace/gimli-glider-short/remotion/tmp/remotion-tmp/$BUNDLE_NAME"
ROOT=~/workspace/gimli-glider-short
CHUNKDIR="$ROOT/out/gimli/chunks"
FRAMEDIR="$ROOT/out/gimli/frames"
LOG="$CHUNKDIR/run.log"
mkdir -p "$CHUNKDIR" "$FRAMEDIR"
export TEMP="$ROOT/remotion/tmp/remotion-tmp" TMP="$ROOT/remotion/tmp/remotion-tmp" REMOTION_TMP="$ROOT/remotion/tmp/remotion-tmp"
cd "$ROOT/remotion" || exit 1

frame_count() { ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of default=noprint_wrappers=1:nokey=1 "$1" 2>/dev/null | tr -dc '0-9'; }

TOTAL=2029; SIZE=50; NCHUNKS=41
i=0
while [ "$i" -lt "$NCHUNKS" ]; do
  i=$((i + 1))
  A=$(( (i - 1) * SIZE )); B=$(( A + SIZE - 1 )); [ "$B" -ge "$TOTAL" ] && B=$((TOTAL - 1))
  CHUNK=$(printf "c%02d" "$i")
  OUT="$CHUNKDIR/${CHUNK}_f${A}-${B}.mp4"
  FDIR="$FRAMEDIR/$CHUNK"
  EXPECTED=$((B - A + 1))
  if [ -f "$OUT" ]; then
    GOT=$(frame_count "$OUT")
    if [ "$GOT" = "$EXPECTED" ]; then echo "$(date -u +%FT%TZ) $CHUNK $A-$B SKIP (already $GOT frames)" | tee -a "$LOG"; continue; fi
    echo "$(date -u +%FT%TZ) $CHUNK $A-$B REDO (had $GOT, want $EXPECTED)" | tee -a "$LOG"
  fi
  echo "$(date -u +%FT%TZ) $CHUNK $A-$B START bundle=$BUNDLE_NAME" | tee -a "$LOG"
  mkdir -p "$FDIR"
  unshare -U -n --map-root-user bash -c '
    ip link set lo up
    python3 -m http.server 8931 --bind 127.0.0.1 --directory "$0" >/tmp/http8931.log 2>&1 &
    SRV=$!
    sleep 1
    SERVE_URL=http://127.0.0.1:8931 node scripts/render-frames.mjs "$1" "$2"
    RC=$?
    kill $SRV 2>/dev/null
    exit $RC
  ' "$BUNDLE" "$FDIR" "$A-$B" || { echo "$(date -u +%FT%TZ) $CHUNK $A-$B render-frames FAILED" | tee -a "$LOG"; continue; }
  # Encode the saved frames to the chunk mp4 (sorted by frame number).
  NORM=$(mktemp -d)
  python3 -c "import os,re,shutil,sys; [shutil.copy(os.path.join(sys.argv[1],f), os.path.join(sys.argv[2],'frame-%05d.jpeg'%int(re.search(r'(\d+)',f).group(1)))) for f in os.listdir(sys.argv[1]) if f.startswith('element-')]" "$FDIR" "$NORM"
  ffmpeg -y -v error -framerate 30 -start_number "$A" -i "$NORM/frame-%05d.jpeg" -frames:v "$EXPECTED" -c:v libx264 -crf 16 -pix_fmt yuv420p "$OUT"
  rm -rf "$NORM"
  GOT=$(frame_count "$OUT")
  if [ "$GOT" = "$EXPECTED" ]; then echo "$(date -u +%FT%TZ) $CHUNK $A-$B DONE frames=$GOT" | tee -a "$LOG";
  else echo "$(date -u +%FT%TZ) $CHUNK $A-$B BAD COUNT got=$GOT want=$EXPECTED (frames kept in $FDIR, will retry)" | tee -a "$LOG"; fi
done
echo "$(date -u +%FT%TZ) ALL CHUNKS attempted. Check $LOG and $CHUNKDIR." | tee -a "$LOG"
ls -lh "$CHUNKDIR"
