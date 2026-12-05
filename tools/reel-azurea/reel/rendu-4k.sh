#!/usr/bin/env bash
# Master 4K du Reel (2160 × 3840) : le montage est dessiné à double densité en N segments parallèles,
# puis les segments sont assemblés sans réencodage.
#   ./rendu-4k.sh out/video-4k.mp4            (images seules, quasi sans perte : crf 10)
#   ./rendu-4k.sh out/video-4k-st.mp4 --subs  (avec le texte de la voix off)
# Besoin : plans4k/ (RES=2160 PLANS=plans4k node prepare-plans.mjs …) et site4k/ (DPR=3 SITE=site4k POLICE=luxe node capture-site.mjs …)
set -euo pipefail
cd "$(dirname "$0")"
SORTIE="$1"; shift
N="${N:-4}"
TOTAL=$(node -e "const t=require('./timeline.json');console.log(Math.round(t.DURATION*t.FPS))")
FPS=$(node -e "console.log(require('./timeline.json').FPS)")
TMP="out/segments-$$"; mkdir -p "$TMP"
for i in $(seq 0 $((N - 1))); do
  a=$(( TOTAL * i / N )); b=$(( TOTAL * (i + 1) / N ))
  from=$(awk -v f="$a" -v r="$FPS" 'BEGIN{printf "%.6f", f/r}'); to=$(awk -v f="$b" -v r="$FPS" 'BEGIN{printf "%.6f", f/r}')
  node render.mjs "$TMP/seg-$i.mp4" --scale=2 --plans=plans4k --site=site4k --from="$from" --to="$to" --crf=10 --preset=fast "$@" > "$TMP/seg-$i.log" 2>&1 &
done
wait
for i in $(seq 0 $((N - 1))); do echo "file 'seg-$i.mp4'"; done > "$TMP/liste.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$TMP/liste.txt" -c copy -movflags +faststart "$SORTIE"
n=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames,width,height -of csv=p=0 "$SORTIE")
echo "✓ $SORTIE : $n (attendu : 2160,3840,$TOTAL)"
rm -rf "$TMP"
