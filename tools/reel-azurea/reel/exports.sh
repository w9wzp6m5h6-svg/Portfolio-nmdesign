#!/usr/bin/env bash
# Exports du Reel v2 à partir du master image 4K et des mix audio (musique/out).
#   ./exports.sh <dossier de sortie>
# Besoin : out/video-4k.mp4 (rendu-4k.sh) et out/video-st-1080.mp4 (render.mjs --subs --plans=plans4k --site=site4k)
set -euo pipefail
cd "$(dirname "$0")"
O="$1"; A="${AUDIO:-../musique/out}"; mkdir -p "$O"
V4K=out/video-4k.mp4
# couleurs : BT.709 explicite, lu à l'identique par iPhone et Instagram.
# Un rendu sans balise (ancien render.mjs) est en BT.601 : colormatrix le convertit sans changer la luminosité.
cm(){ [ "$(ffprobe -v error -select_streams v:0 -show_entries stream=color_space -of csv=p=0 "$1")" = bt709 ] && echo null || echo colormatrix=bt601:bt709; }
BAL=(-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv)
# master 4K : H.264 High 5.1, AAC 320 kb/s
ffmpeg -v error -y -i "$V4K" -i "$A/mix-voix.wav" -map 0:v -map 1:a -vf "$(cm "$V4K")" -c:v libx264 -preset slow -crf 16 -maxrate 50M -bufsize 100M -profile:v high -level 5.1 \
  -pix_fmt yuv420p "${BAL[@]}" -g 60 -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart "$O/azurea-reel-4k.mp4"
# Instagram 1080 × 1920, réduit depuis le 4K (Lanczos) : mêmes réglages que la v1
I1080=(-vf "scale=1080:1920:flags=lanczos,$(cm "$V4K")" "${BAL[@]}" -c:v libx264 -preset slow -crf 17 -maxrate 16M -bufsize 32M -profile:v high -level 4.1 -g 60 -pix_fmt yuv420p)
ffmpeg -v error -y -i "$V4K" -i "$A/mix-voix.wav" -map 0:v -map 1:a "${I1080[@]}" -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "$O/azurea-reel-instagram-1080.mp4"
# sans voix : même image, musique seule (image recopiée sans réencodage)
ffmpeg -v error -y -i "$O/azurea-reel-instagram-1080.mp4" -i "$A/music.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "$O/azurea-reel-sans-voix-1080.mp4"
# sous-titres à l'image
ffmpeg -v error -y -i out/video-st-1080.mp4 -i "$A/mix-voix.wav" -map 0:v -map 1:a -vf "$(cm out/video-st-1080.mp4)" "${BAL[@]}" -c:v libx264 -preset slow -crf 17 -maxrate 16M -bufsize 32M -profile:v high -level 4.1 -g 60 -pix_fmt yuv420p \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "$O/azurea-reel-sous-titres-1080.mp4"
# couverture : l'image de 14,6 s (titre AZURÉA / YACHT CHARTER EXPERIENCE), comme en v1
ffmpeg -v error -y -i "$O/azurea-reel-4k.mp4" -vf "select=eq(n\,438)" -frames:v 1 -q:v 2 "$O/couverture-reel.jpg"
for f in "$O"/*.mp4; do
  printf "%-36s %s  " "$(basename "$f")" "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,nb_frames,level -of csv=p=0 "$f")"
  ffmpeg -hide_banner -nostats -i "$f" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):" | tr -s ' ' | tr '\n' ' '; echo " $(du -h "$f" | cut -f1)"
done
