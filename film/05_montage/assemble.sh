#!/usr/bin/env bash
# NM DESIGN — Inside the Creative Mind · assemblage final.
#
# Raccorde les segments rendus par film/04_graphiques/render.mjs, pose la
# bande-son originale normalisée pour Instagram (−14 LUFS intégré, crête
# vraie −1,5 dBTP, mesure en deux passes) et encode le master de diffusion.
#
#   bash film/05_montage/assemble.sh [V01]
#
# Entrées : film/05_montage/build/render/c*.mp4, film/03_audio/build/score_mix.wav
# Sorties : film/06_export/NM-DESIGN_Inside-the-creative-mind_<V>_1080x1920.mp4      (master)
#           film/06_export/NM-DESIGN_Inside-the-creative-mind_<V>_1080x1920_IG.mp4   (à publier)
# SKIP_MASTER=1 : ne refait que la version IG.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
V="${1:-V01}"
B="$ROOT/05_montage/build"
OUT="$ROOT/06_export/NM-DESIGN_Inside-the-creative-mind_${V}_1080x1920.mp4"
IG="$ROOT/06_export/NM-DESIGN_Inside-the-creative-mind_${V}_1080x1920_IG.mp4"
WAV="$ROOT/03_audio/build/score_mix.wav"
mkdir -p "$ROOT/06_export" "$B/render"

# 1) image : concaténation sans réencodage (segments encodés à l'identique)
LIST="$B/render/concat.txt"
: > "$LIST"
for f in $(ls "$B"/render/c*.mp4 | sort -V); do echo "file '$f'" >> "$LIST"; done
ffmpeg -v error -y -f concat -safe 0 -i "$LIST" -c copy "$B/render/picture.mp4"
N=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$B/render/picture.mp4")
echo "images : $N (attendu 1680)"
[ "$N" = "1680" ] || { echo "nombre d'images inattendu" >&2; exit 1; }

# 2) son : loudnorm en deux passes (mesure puis correction linéaire)
J=$(ffmpeg -hide_banner -nostats -i "$WAV" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
get() { echo "$J" | python3 -I -c "import json,sys; print(json.load(sys.stdin)['$1'])"; }
LN="loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true"

# 3) encodage H.264 + AAC, BT.709, faststart (lecture immédiate sur mobile)
#    master : qualité maximale (archive / montage) ;
#    IG     : débit plafonné à 20 Mb/s (recommandation Reels ≤ 25 Mb/s), à publier.
encode() {  # $1 = sortie, $2.. = options vidéo
  local out="$1"; shift
  ffmpeg -v error -y -i "$B/render/picture.mp4" -i "$WAV" \
    -map 0:v -map 1:a \
    -c:v libx264 -preset slow "$@" -profile:v high -level 4.2 -pix_fmt yuv420p \
    -x264-params "keyint=60:min-keyint=30" \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
    -af "$LN,afade=t=out:st=55.7:d=0.3,aresample=48000" -c:a aac -b:a 320k -ar 48000 \
    -t 56.0 -movflags +faststart \
    -metadata title="NM DESIGN — Inside the Creative Mind ($V)" \
    "$out"
}
[ "${SKIP_MASTER:-0}" = "1" ] || encode "$OUT" -crf 16
encode "$IG" -crf 18 -maxrate 20M -bufsize 40M

for f in "$OUT" "$IG"; do
  [ -f "$f" ] || continue
  echo "→ $f  ($(du -h "$f" | cut -f1))"
  ffmpeg -hide_banner -nostats -i "$f" -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary/,$p' | grep -E "I:|Peak:|LRA:" || true
done
