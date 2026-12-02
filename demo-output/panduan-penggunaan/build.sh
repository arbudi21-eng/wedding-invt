#!/usr/bin/env bash
set -euo pipefail

# Build "Panduan Penggunaan Wed-Inv" demo video
# Requirements: ffmpeg, edge-tts (pip install edge-tts), Node.js + Playwright for HTML screenshots
#   npm i -D playwright && npx playwright install chromium
# Usage: bash build.sh

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

mkdir -p frames/scenes audio tmp

VOICE="${VOICE:-id-ID-ArdiNeural}"
RATE="${RATE:-+0%}"
FPS=30

SCENES=(01-hook 02-pilih-desain 03-isi-detail 04-personalisasi 05-pratinjau-simpan 06-terbitkan-bagikan 07-selesai)
# durations in seconds (must match scenes.json)
DURS=(4 6 6 8 5 8 4)

echo "[1/4] Render scene HTML -> PNG (1920x1080)"
for s in "${SCENES[@]}"; do
  echo "  - $s"
  npx --yes playwright screenshot --browser=chromium --viewport-size=1920,1080 "file://$ROOT/scenes/$s.html" "frames/scenes/$s.png"
done

echo "[2/4] Generate narration audio (edge-tts)"
for s in "${SCENES[@]}"; do
  echo "  - $s ($VOICE)"
  edge-tts --voice "$VOICE" --rate="$RATE" --file "narration/$s.txt" --write-media "audio/$s.mp3"
done

echo "[3/4] Build per-scene video segments"
> tmp/list.txt
for i in "${!SCENES[@]}"; do
  s="${SCENES[$i]}"
  d="${DURS[$i]}"
  # Fit audio to scene: pad/trim to exact duration, keep video as still
  ffmpeg -y -loop 1 -t "$d" -i "frames/scenes/$s.png" -i "audio/$s.mp3" \
    -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,format=yuv420p,fps=$FPS" \
    -af "apad,atrim=0:$d,asetpts=PTS-STARTPTS" \
    -c:v libx264 -preset medium -crf 20 -c:a aac -b:a 192k -shortest \
    "tmp/$s.mp4"
  printf "file '%s/tmp/%s.mp4'\n" "$ROOT" "$s" >> tmp/list.txt
done

echo "[4/4] Concatenate -> output.mp4"
ffmpeg -y -f concat -safe 0 -i tmp/list.txt -c copy output.mp4

echo "Done: $ROOT/output.mp4"
