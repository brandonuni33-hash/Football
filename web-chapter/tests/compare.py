"""Analyse deux relectures de tests/film.mjs. Aucune valeur de pose injectée."""
import json, sys, math, statistics as stats
from pathlib import Path
def load(path): return json.loads((Path(path)/'trace.json').read_text())
ref = load(sys.argv[1] if len(sys.argv)>1 else 'captures/v1')
test = load(sys.argv[2] if len(sys.argv)>2 else 'captures/v2')
assert ref['history']==test['history'] and [x[:9] for x in ref['frames']]==[x[:9] for x in test['frames']]
print(len(test['frames']),"pas identiques pour le héros et le ballon dans le plan du terrain.")
for label,run in [('V1',ref),('V2',test)]:
    frames = run['frames']
    print(label)
    speeds=[]; lowest=[]; deltas=[]
    for a,b in zip(frames,frames[1:]):
        if a[0]!=b[0]: continue
        for foot in (9,10):
            for pt in (0,1):
                u,v=a[foot][pt], b[foot][pt]
                lowest.append(v[1])
                slip=math.hypot(u[0]-v[0],u[2]-v[2])*60
                if max(u[1],v[1])<.025 and math.hypot(*b[5:7])>1:
                    speeds.append(slip)
                deltas.append(math.dist(u,v))
    print("Échantillons sous 25 mm à plus de 1 m/s",len(speeds),"vitesse tangentielle médiane, moyenne, P90 (m/s)",*[round(v,3) for v in (stats.median(speeds),stats.mean(speeds),stats.quantiles(speeds,n=10)[8])])
    print("Hauteur minimale, déplacement P99 (m)",round(min(lowest),4),round(stats.quantiles(deltas,n=100)[98],4))
    for segment,frame,events in run['history']:
        if not any(e in events for e in ('pass-0','shoot-0','touch-0')):continue
        row=next(f for f in frames if f[:2]==[segment,frame-1])
        print(events[0],segment,frame,'distance horizontale juste avant (repère avant-pied à 13 cm de la cheville, centre du ballon, cm)',round(100*min(math.dist([x[0],x[2]],row[7:9]) for x in (row[9][1],row[10][1])),1))
