# Repère les phrases dans la voix (énergie par tranches de 10 ms) : python3 phrases.py <dossier numpy> voix48.f32 phrases.json
# voix48.f32 : ffmpeg -i voix.wav -f f32le -ac 1 -ar 48000 voix48.f32
import sys, json
sys.path.insert(0, sys.argv[1])
import numpy as np
x = np.fromfile(sys.argv[2], dtype=np.float32); SR = 48000; hop = int(0.01*SR)
fr = []
for k in range(0, len(x)-hop, hop):
    seg = x[k:k+hop]*np.hanning(hop); P = np.abs(np.fft.rfft(seg))**2; f = np.fft.rfftfreq(hop, 1/SR)
    fr.append((10*np.log10(P.sum()+1e-12), 10*np.log10(P[f<800].sum()+1e-12)))
fr = np.array(fr); tot = fr[:,0]; lo = fr[:,1]
floor = np.percentile(tot, 20)
on = tot > floor + 14
# supprimer les clics : séquences actives < 60 ms sans énergie grave
runs=[]; i=0
while i < len(on):
    if on[i]:
        j=i
        while j < len(on) and on[j]: j+=1
        runs.append([i,j]); i=j
    else: i+=1
runs=[r for r in runs if (r[1]-r[0])>=6 or lo[r[0]:r[1]].max() > floor+20]
# fusionner les pauses < 0.6 s
ph=[]
for r in runs:
    if ph and r[0]-ph[-1][1] < 60: ph[-1][1]=r[1]
    else: ph.append(r[:])
out=[{"start":round(a*0.01,3),"end":round(b*0.01,3)} for a,b in ph]
print("plancher %.1f dB" % floor)
for p in out: print(f"{p['start']:7.2f} → {p['end']:7.2f}  ({p['end']-p['start']:.2f} s)")
json.dump(out, open(sys.argv[3],'w'))
