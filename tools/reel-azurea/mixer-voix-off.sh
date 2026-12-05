#!/usr/bin/env bash
# AZURÉA — Reel NM Design : pose la voix off enregistrée sur le Reel, sans rien refaire d'autre.
#
#   ./mixer-voix-off.sh                     # lit enregistrements/vo-*.wav
#   ./mixer-voix-off.sh /chemin/vers/prises # ou un autre dossier
#
# Ce que fait le script :
#   1. place chaque prise à son emplacement (minutage du montage, voir SCRIPT-VOIX-OFF.md) ;
#   2. met la voix à un niveau régulier (-16 LUFS) ;
#   3. baisse la musique sous la voix uniquement quand elle parle (ducking) ;
#   4. protège les crêtes (-1,5 dBTP) et remet la vidéo sans la réencoder.
# Sorties : ../01_exports/azurea-reel-avec-voix-off.mp4 et ../02_audio/mix-avec-voix-off.wav
# Une prise manquante est simplement ignorée (avec un avertissement) : on peut tester bloc par bloc.
# Besoin : ffmpeg (et ffprobe).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
PRISES="${1:-$HERE/enregistrements}"
VIDEO="${VIDEO:-$HERE/../01_exports/azurea-reel-sans-voix-off.mp4}"
MUSIQUE="${MUSIQUE:-$HERE/../02_audio/musique-mix-final.wav}"
SORTIE="${SORTIE:-$HERE/../01_exports/azurea-reel-avec-voix-off.mp4}"
MIX_WAV="${MIX_WAV:-$HERE/../02_audio/mix-avec-voix-off.wav}"
SOUFFLE="${SOUFFLE:-0.35}"   # la prise démarre ce temps avant l'emplacement : la respiration précède le premier mot
VOIX_DB="${VOIX_DB:-0}"     # réglage fin du niveau de la voix (ex. VOIX_DB=1.5 ou VOIX_DB=-1)

# fichier | premier mot à (s) | durée maximale (s) — identique à SCRIPT-VOIX-OFF.md et voix-off.srt
EMPLACEMENTS=(
  "vo-1a.wav|1.0|2.8"
  "vo-1b.wav|6.2|5.4"
  "vo-2a.wav|13.6|7.6"
  "vo-2b.wav|23.8|7.2"
  "vo-3.wav|34.0|3.4"
)

for f in "$VIDEO" "$MUSIQUE"; do [ -f "$f" ] || { echo "Fichier introuvable : $f" >&2; exit 1; }; done

inputs=(-i "$MUSIQUE")
chaine=""
n=0
for e in "${EMPLACEMENTS[@]}"; do
  IFS='|' read -r fichier debut max <<<"$e"
  prise="$PRISES/$fichier"
  if [ ! -f "$prise" ]; then echo "• $fichier absent : emplacement laissé vide"; continue; fi
  duree=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$prise")
  limite=$(awk -v m="$max" -v s="$SOUFFLE" 'BEGIN{print m+s}')
  if awk -v d="$duree" -v l="$limite" 'BEGIN{exit !(d>l)}'; then
    echo "  ! $fichier dure ${duree}s pour ${limite}s prévues : elle débordera sur la suite, à resserrer." >&2
  fi
  ms=$(awk -v t="$debut" -v s="$SOUFFLE" 'BEGIN{v=(t-s)*1000; if(v<0)v=0; printf "%d", v}')
  n=$((n + 1))
  inputs+=(-i "$prise")
  chaine+="[$n:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=mono,pan=stereo|c0=c0|c1=c0,adelay=${ms}|${ms}[v$n];"
  echo "✓ $fichier posée à $(awk -v m="$ms" 'BEGIN{printf "%.2f", m/1000}') s (premier mot vers ${debut} s)"
done
[ "$n" -gt 0 ] || { echo "Aucune prise trouvée dans $PRISES (attendu : vo-1a.wav … vo-3.wav)." >&2; exit 1; }

voix=""; for i in $(seq 1 "$n"); do voix+="[v$i]"; done
graphe="${chaine}${voix}amix=inputs=$n:normalize=0:duration=longest,apad,atrim=0:38,"
graphe+="highpass=f=80,loudnorm=I=-16:TP=-3:LRA=7,aresample=48000,volume=${VOIX_DB}dB,asplit=2[voix][cle];"
graphe+="[0:a][cle]sidechaincompress=threshold=0.025:ratio=5:attack=25:release=450:knee=4[musique];"
graphe+="[musique][voix]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.84:level=disabled,aresample=48000[a]"

ffmpeg -v error -y "${inputs[@]}" -filter_complex "$graphe" -map "[a]" -c:a pcm_s24le "$MIX_WAV"
ffmpeg -v error -y -i "$VIDEO" -i "$MIX_WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart "$SORTIE"

echo
echo "Sonie du mix avec voix off :"
ffmpeg -hide_banner -nostats -i "$MIX_WAV" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):" | sed 's/^ */  /'
echo "→ $SORTIE"
echo "→ $MIX_WAV"
