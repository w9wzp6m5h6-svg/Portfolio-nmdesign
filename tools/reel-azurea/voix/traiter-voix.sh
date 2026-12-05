#!/usr/bin/env bash
# Voix off du Reel : de l'enregistrement d'origine (jamais modifié) à la voix traitée que lit musique/song.js.
#   ./traiter-voix.sh /chemin/Nouvel_enregistrement_34.m4a
# Sortie (non versionnée) : voix.wav (mono 48 kHz) et voix-traitee.wav (chaîne de chaine-voix.txt).
# Les phrases se repèrent avec phrases.py, le texte et le minutage des mots avec transcrire.py (faster-whisper).
# Le placement de chaque phrase sur l'image est écrit dans musique/score.js (VO_TAKES).
set -euo pipefail
cd "$(dirname "$0")"
ffmpeg -v error -y -i "$1" -ac 1 -ar 48000 -c:a pcm_f32le voix.wav
ffmpeg -v error -y -i voix.wav -af "$(cat chaine-voix.txt)" -c:a pcm_f32le voix-traitee.wav
ffmpeg -hide_banner -nostats -i voix-traitee.wav -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | sed 's/^ */voix traitée : /'
