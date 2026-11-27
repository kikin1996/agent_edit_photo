#!/usr/bin/env bash
# Livelier colours for flat/overcast drone photos.
# Usage: ./drone-vibrance.sh <input.jpg> <output.jpg> [strong|soft]
set -euo pipefail
in="$1"; out="$2"; mode="${3:-strong}"

if [ "$mode" = "soft" ]; then
  VF="curves=all='0/0 0.08/0.04 0.5/0.5 0.92/0.96 1/1',vibrance=intensity=0.32,eq=saturation=1.04:contrast=1.05,unsharp=5:5:0.5"
else
  VF="curves=all='0/0 0.08/0.04 0.5/0.5 0.92/0.96 1/1',vibrance=intensity=0.45,eq=saturation=1.12:contrast=1.05,colorbalance=rm=0.02:gm=0.01:bm=-0.02,unsharp=5:5:0.5"
fi

ffmpeg -v error -y -i "$in" -vf "$VF" -qmin 1 -qmax 1 -q:v 1 "$out"
