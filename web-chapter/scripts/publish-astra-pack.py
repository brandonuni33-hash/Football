"""Publish an animation-only pack from a Blender-baked GLB for a pinned actor.
Usage: python3 scripts/publish-astra-pack.py ACTOR.glb MOTIONS.glb OUT.json 'authored name=canonical name' ...
The authored basis must match; this is not a retargeter. No root/leg/translation bindings."""
import sys, json, struct, re, hashlib, math
from pathlib import Path
actor, source, output, *bindings = sys.argv[1:]
def parse(p):
    data = Path(p).read_bytes()
    magic, ver, length, size, kind = struct.unpack_from('<4sIII4s',data)
    assert (magic,ver,length,kind)==(b'glTF',2,len(data),b'JSON')
    return json.loads(data[20:20+size]), data[28+size:]
def values(d,blob,i,kind,n):
    a=d['accessors'][i];v=d['bufferViews'][a['bufferView']]
    assert a['componentType']==5126 and a['type']==kind and not a.get('sparse')
    assert not v.get('byteStride') or v['byteStride']==n*4
    return struct.unpack_from('<'+'f'*(a['count']*n),blob,v.get('byteOffset',0)+a.get('byteOffset',0))
def signatures(d):
    parents={k:p for p,x in enumerate(d['nodes']) for k in x.get('children',[])}
    by={}
    for i,x in enumerate(d['nodes']):
        key=x.get('name')
        if not key: continue
        chain=[]
        while i in parents:
            i=parents[i];v=d['nodes'][i];name=v.get('name')
            if name in {'Hips','Spine','Chest','Thoracic','Lumbar','Neck'} or name and re.fullmatch(r'[A-Za-z]+\.[LR]',name):
                chain.append(name)
        by[key]=([x.get(k,dflt) for k,dflt in [('rotation',[0,0,0,1]),('translation',[0,0,0]),('scale',[1,1,1])]],chain)
    return by
actor_doc,_=parse(actor); doc,blob=parse(source)
base=signatures(actor_doc); motion=signatures(doc)
allowed=re.compile(r'^(Spine|Chest|Thoracic|Lumbar|Neck|Head|(Shoulder|Cap|UpperArm|Forearm|Hand|Toe|Tip)\.[LR])$')
canonical={'STP • Course inclinée','STP • Course libre','STP • Conduite serrée','STP • Feinte droite puis gauche','Frappe','Micro','PivotD90','PivotG90','Relance'}
assert bindings
out=[]
for binding in bindings:
    name,key=binding.split('=',1)
    assert key in canonical and not any(x['name']==key for x in out)
    clip=next(c for c in doc['animations'] if c['name']==name)
    tracks=[]
    for c in clip['channels']:
        b=doc['nodes'][c['target']['node']]['name']
        if c['target']['path']!='rotation' or not allowed.fullmatch(b): continue
        if b not in base:
            print('Excluded (not in vetted mobile rig):',b)
            continue
        a, pa=base[b]; q, pq=motion[b]
        assert pa==pq, (b, 'hierarchy')
        assert abs(abs(sum(i*j for i,j in zip(a[0],q[0])))-1)<1e-5, (b,'rotation basis')
        assert max(abs(i-j) for u,v in zip(a[1:],q[1:]) for i,j in zip(u,v))<1e-5, (b,'scale or bind offset')
        s=clip['samplers'][c['sampler']]
        interpolation=s.get('interpolation','LINEAR')
        assert interpolation in {'LINEAR','STEP'}
        ts=values(doc,blob,s['input'],'SCALAR',1);vs=values(doc,blob,s['output'],'VEC4',4)
        if interpolation=='STEP':
            assert max(abs(x-y) for i in range(0,len(vs),4) for x,y in zip(vs[:4],vs[i:i+4]))<1e-6
        assert len(ts)>=2 and len(vs)==4*len(ts) and all(t<u for t,u in zip(ts,ts[1:]))
        values_round=[]
        for i in range(0,len(vs),4):
            q=vs[i:i+4];n=math.sqrt(sum(v*v for v in q))
            assert abs(n-1)<.02
            values_round.extend(round(x/n,8) for x in q)
        tracks.append({'bone':b,'times':[round(t,7) for t in ts],'values':values_round})
    assert tracks, name
    out.append({'name':key,'source':name,'duration':max(t['times'][-1] for t in tracks),'tracks':tracks})
Path(output).write_text(json.dumps({'format':1,'engine':'stp-engine/1','rig':'stp-humanoid/yup-zforward/1','actorSha':hashlib.sha256(Path(actor).read_bytes()).hexdigest(),'clips':out},separators=(',',':'),ensure_ascii=False)+'\n')
print(f'{output} — {[(x["source"],len(x["tracks"])) for x in out]}')
