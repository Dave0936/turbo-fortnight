#!/usr/bin/env bash
# usage: tools/encode.sh [MIX.wav]   frames in out/frames → final/lighthouse_flythrough*.mp4
set -euo pipefail; cd "$(dirname "$0")/.."; mkdir -p final
ffmpeg -v error -y -framerate 30 -i out/frames/f%04d.png -frames:v 360 \
  -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p" \
  -c:v libx264 -preset slow -crf 15 -profile:v high -level 4.1 -maxrate 45M -bufsize 60M -g 30 -bf 2 -x264-params "aq-mode=3:deblock=-1,-1" \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart final/lighthouse_flythrough_silent.mp4
[ $# -gt 0 ] && ffmpeg -v error -y -i final/lighthouse_flythrough_silent.mp4 -i "$1" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -t 12 -movflags +faststart final/lighthouse_flythrough.mp4
ls -la final
