#!/usr/bin/env bash
# NM DESIGN — Creative Universe (V2) · assemblage final.
#
# Raccorde les segments rendus (PAGE=v2.html node film/04_graphiques/render.mjs
# frames …) et produit deux versions de la même image, montée sur la grille de
# « Headlines » (152 BPM, mesure de demi-tempo 3,158 s, drop à 9,474 s) :
#
#   A) …_V02_1080x1920_IG.mp4           beat original (même humeur) + sound design,
#                                        −14 LUFS / −1,5 dBTP : publiable tel quel.
#   B) …_V02_1080x1920_IG_SFX-seuls.mp4  sound design SEUL (−18 LUFS), sans musique :
#                                        pour ajouter « Headlines » dans Instagram
#                                        (voir film/README.md, section V2).
#   + master qualité archive (A, CRF 16).
#
#   bash film/05_montage/assemble_v2.sh [V02]
#
# Entrées : film/05_montage/build/render_v2/c*.mp4,
#           film/03_audio/build/v2_mix.wav, film/03_audio/build/v2_sfx.wav
# SKIP_MASTER=1 : ne refait que les versions IG.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
V="${1:-V02}"
B="$ROOT/05_montage/build"
R="$B/render_v2"
NAME="$ROOT/06_export/NM-DESIGN_Creative-Universe_${V}_1080x1920"
FRAMES=1710; DUR=57.0
mkdir -p "$ROOT/06_export"

# 1) image : concaténation sans réencodage
LIST="$R/concat.txt"; : > "$LIST"
for f in $(ls "$R"/c*.mp4 | sort -V); do echo "file '$f'" >> "$LIST"; done
ffmpeg -v error -y -f concat -safe 0 -i "$LIST" -c copy "$R/picture.mp4"
N=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$R/picture.mp4")
echo "images : $N (attendu $FRAMES)"
[ "$N" = "$FRAMES" ] || { echo "nombre d'images inattendu" >&2; exit 1; }

# 2) son : loudnorm en deux passes (mesure, puis correction linéaire)
ln_filter() {  # $1 = wav, $2 = LUFS cible
  local J
  J=$(ffmpeg -hide_banner -nostats -i "$1" -af "loudnorm=I=$2:TP=-1.5:LRA=11:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
  get() { echo "$J" | python3 -I -c "import json,sys; print(json.load(sys.stdin)['$1'])"; }
  echo "loudnorm=I=$2:TP=-1.5:LRA=11:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true"
}

# 3) encodage H.264 + AAC, BT.709, faststart
encode() {  # $1 = sortie, $2 = wav, $3 = filtre loudnorm, $4 = titre, $5.. = options vidéo
  local out="$1" wav="$2" ln="$3" title="$4"; shift 4
  ffmpeg -v error -y -i "$R/picture.mp4" -i "$wav" \
    -map 0:v -map 1:a \
    -c:v libx264 -preset slow "$@" -profile:v high -level 4.2 -pix_fmt yuv420p \
    -x264-params "keyint=60:min-keyint=30" \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
    -af "$ln,afade=t=out:st=56.6:d=0.4,aresample=48000" -c:a aac -b:a 320k -ar 48000 \
    -t $DUR -movflags +faststart \
    -metadata title="$title" \
    "$out"
}
LN_A=$(ln_filter "$ROOT/03_audio/build/v2_mix.wav" -14)
LN_B=$(ln_filter "$ROOT/03_audio/build/v2_sfx.wav" -18)
IG=(-crf 18 -maxrate 20M -bufsize 40M)
[ "${SKIP_MASTER:-0}" = "1" ] || encode "${NAME}.mp4" "$ROOT/03_audio/build/v2_mix.wav" "$LN_A" "NM DESIGN — Creative Universe ($V)" -crf 16
encode "${NAME}_IG.mp4" "$ROOT/03_audio/build/v2_mix.wav" "$LN_A" "NM DESIGN — Creative Universe ($V)" "${IG[@]}"
encode "${NAME}_IG_SFX-seuls.mp4" "$ROOT/03_audio/build/v2_sfx.wav" "$LN_B" "NM DESIGN — Creative Universe ($V) · SFX seuls" "${IG[@]}"

for f in "${NAME}.mp4" "${NAME}_IG.mp4" "${NAME}_IG_SFX-seuls.mp4"; do
  [ -f "$f" ] || continue
  echo "→ $f  ($(du -h "$f" | cut -f1))"
  ffmpeg -hide_banner -nostats -i "$f" -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary/,$p' | grep -E "I:|Peak:" || true
done
