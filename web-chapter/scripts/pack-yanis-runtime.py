"""Pack Astra's delivered runtime for the lab without changing bones or mesh data."""
import io, json, struct, sys
from pathlib import Path
from PIL import Image

source, dest = map(Path, sys.argv[1:3])
raw = source.read_bytes()
header = struct.unpack_from('<III', raw)
assert header == (0x46546c67, 2, len(raw))
n = struct.unpack_from('<I', raw, 12)[0]
gl = json.loads(raw[20:20+n])
binary = raw[28+n:]
gl.pop('animations', None) # exercises, not playable assets
references = []
for m in gl['meshes']:
    for p in m['primitives']:
        a = p['attributes']
        references.extend((a, k) for k in a)
        if 'indices' in p:
            references.append((p,'indices'))
        for a in p.get('targets',[]):
            references.extend((a,k) for k in a)
for s in gl['skins']:
    if 'inverseBindMatrices' in s:
        references.append((s, 'inverseBindMatrices'))
used = sorted({d[k] for d,k in references})
mapping = {a:i for i,a in enumerate(used)}
for d,k in references:
    d[k] = mapping[d[k]]
gl['accessors'] = [gl['accessors'][i] for i in used]
textures = {im['bufferView']: im for im in gl['images']}
brefs = [(a,'bufferView') for a in gl['accessors'] if 'bufferView' in a]
for a in gl['accessors']:
    if 'sparse' in a:
        brefs.extend((a['sparse'][k],'bufferView') for k in ('indices','values'))
brefs.extend((a,'bufferView') for a in gl['images'])
bused = sorted({d[k] for d,k in brefs})
bmapping = {a:i for i,a in enumerate(bused)}
for d,k in brefs:
    d[k] = bmapping[d[k]]
out = bytearray()
views = []
for i in bused:
    v = dict(gl['bufferViews'][i])
    off = v.get('byteOffset', 0)
    data = binary[off:off+v['byteLength']]
    if i in textures:
        im = textures[i]
        name = im.get('name','')
        picture = Image.open(io.BytesIO(data))
        max_side = 896 if name == 'Atlas' else (576 if name!='STP Iris 43' else 512)
        picture.thumbnail((max_side,max_side), Image.Resampling.LANCZOS)
        encoded = io.BytesIO()
        if name in ('Pores','Gloss') or picture.mode not in ('RGB','L'):
            picture.save(encoded,format='PNG',optimize=True)
            im['mimeType']='image/png'
        else:
            picture.save(encoded,format='JPEG',quality=90,subsampling=0,optimize=True)
            im['mimeType']='image/jpeg'
        data=encoded.getvalue()
    out.extend(b'\0'*(-len(out)%4))
    v.update(byteOffset=len(out),byteLength=len(data))
    out.extend(data)
    views.append(v)
gl['bufferViews']=views
out.extend(b'\0'*(-len(out)%4))
gl['buffers'][0]['byteLength']=len(out)
meta=json.dumps(gl,separators=(',',':'),ensure_ascii=False).encode()
meta+=b' '*(-len(meta)%4)
dest.write_bytes(struct.pack('<III',header[0],header[1],28+len(out)+len(meta))+
    struct.pack('<II',len(meta),0x4e4f534a)+meta+struct.pack('<II',len(out),0x004e4942)+out)
print(f'{len(raw)} -> {dest.stat().st_size} bytes')
