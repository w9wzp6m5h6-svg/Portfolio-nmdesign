# Transcription mot à mot (faster-whisper, modèle local) : python3 -I transcrire.py <dossier des paquets> <modèle> voix16k.f32 mots.json
# voix16k.f32 : ffmpeg -i voix.wav -f f32le -ac 1 -ar 16000 voix16k.f32
import sys, json
sys.path.insert(0, sys.argv[1])
from faster_whisper import WhisperModel
model = WhisperModel(sys.argv[2], device="cpu", compute_type="int8", cpu_threads=4)
import numpy as np
audio = np.fromfile(sys.argv[3], dtype=np.float32)
segs, info = model.transcribe(audio, language="fr", word_timestamps=True, beam_size=5, vad_filter=False, condition_on_previous_text=False)
out = []
for s in segs:
    print(f"[{s.start:6.2f} → {s.end:6.2f}] {s.text.strip()}")
    for w in s.words:
        out.append({"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3), "p": round(w.probability, 3)})
json.dump(out, open(sys.argv[4], "w"), ensure_ascii=False, indent=0)
print(" ".join(f"{w['w']}({w['s']:.2f}-{w['e']:.2f})" for w in out))
