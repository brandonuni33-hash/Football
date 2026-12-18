"""Combine independently baked mesh and actions (from the same Blender rig).
Usage: python3 scripts/pack-astra-mobile.py mesh.glb clips.glb output.glb.
Only native visual rotation channels are included in the live Lab asset.
"""
import io, json, re, struct, sys
from pathlib import Path
from PIL import Image

def read(path):
    data = Path(path).read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20+size]), data[28+size:]

def align(s, blob):
    s.extend(b'\x00'*(-len(s)%4))
    off=len(s);s.extend(blob)
    return off

d, raw = read(sys.argv[1])
a, actions = read(sys.argv[2])
for n, m in [(n,m) for n in a['nodes'] for m in d['nodes'] if n.get('name')==m.get('name')]:
    for k in ('rotation','translation','scale'):
        assert n.get(k)==m.get(k), (n['name'],k,'different rig bind transform')
payload=bytearray()
views={im['bufferView']: im for im in d.get('images',[])}
for i,v in enumerate(d['bufferViews']):
    start=v.get('byteOffset',0)
    chunk=raw[start:start+v['byteLength']]
    if i in views:
        im=views[i]; name=im.get('name','')
        img=Image.open(io.BytesIO(chunk))
        img.thumbnail((896,896) if name=='Atlas' else (512,512) if name=='Pores' else (320,320),Image.Resampling.LANCZOS)
        buf=io.BytesIO()
        if name in ('Pores','Gloss','Duvet') or img.mode in ('LA','RGBA') and img.getchannel('A').getextrema()!=(255,255):
            img.save(buf,format='PNG',optimize=True);im['mimeType']='image/png'
        else:
            img.convert('RGB').save(buf,format='JPEG',quality=86,optimize=True);im['mimeType']='image/jpeg'
        chunk=buf.getvalue()
    v['byteOffset']=align(payload,chunk);v['byteLength']=len(chunk)
mapping={}
def accessor(index):
    if index in mapping:return mapping[index]
    acc=a['accessors'][index].copy()
    vi=acc['bufferView']; view=a['bufferViews'][vi].copy()
    assert view.get('byteStride') is None
    local=acc.pop('byteOffset',0)
    acc['bufferView']=len(d['bufferViews'])
    count=acc['count']*(4 if acc['type']=='SCALAR' else 16)
    start=view.get('byteOffset',0)+local;blob=actions[start:start+count]
    assert len(blob)==count
    view['byteOffset']=align(payload,blob);view['byteLength']=count
    d['bufferViews'].append(view)
    oi=len(d['accessors']);d['accessors'].append(acc);mapping[index]=oi
    return oi
names={n.get('name'):i for i,n in enumerate(d['nodes'])}
d['animations']=[]
allowed=re.compile(r'^(Spine|Chest|Thoracic|Lumbar|Neck|Head|(Shoulder|Cap|UpperArm|Forearm|Hand|Toe|Tip)\.[LR])$')
for source in a['animations']:
    clip={'name':source['name'],'channels':[],'samplers':[]}
    for c in source['channels']:
        node=a['nodes'][c['target']['node']]['name']
        if c['target']['path']!='rotation' or not allowed.fullmatch(node) or node not in names:continue
        s=source['samplers'][c['sampler']]
        clip['channels'].append({'sampler':len(clip['samplers']),'target':{'path':'rotation','node':names[node]}})
        clip['samplers'].append({'input':accessor(s['input']),'output':accessor(s['output']),'interpolation':s.get('interpolation','LINEAR')})
    assert clip['channels'], source['name']
    d['animations'].append(clip)
align(payload,b'')
d['buffers']=[{'byteLength':len(payload)}]
js=json.dumps(d,separators=(',',':'),ensure_ascii=False).encode()
js+=b' '*(-len(js)%4)
data=struct.pack('<4sII',b'glTF',2,len(js)+len(payload)+28)+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(payload),b'BIN\x00')+payload
Path(sys.argv[3]).write_bytes(data)
print(len(data),[(c['name'],len(c['channels'])) for c in d['animations']])
