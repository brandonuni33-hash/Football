"""Pack candidate runtime files for a protected static preview (optional)."""
import gzip,json,sys
from pathlib import Path
src,dst=map(Path,sys.argv[1:]);dst.mkdir(parents=True,exist_ok=True)
packs={}
for p in sorted(src.glob('*.glb')):
 data=gzip.compress(p.read_bytes(),compresslevel=9,mtime=0);parts=[]
 for i in range(0,len(data),425000):
  name=p.stem+'-%02d.part'%(i//425000)
  (dst/name).write_bytes(data[i:i+425000]);parts.append(name)
 packs[p.name]=parts
(dst/'packs.json').write_text(json.dumps(packs))
