"""Produce a contact sheet from one or two local QA runs (requires Pillow)."""
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw
import argparse
p=argparse.ArgumentParser()
p.add_argument('run', type=Path)
p.add_argument('output', type=Path)
p.add_argument('--compare', type=Path)
p.add_argument('--filter', default='desktop_')
p.add_argument('--columns', type=int, default=3)
a=p.parse_args()
images=sorted(n for n in a.run.glob('*.png') if a.filter in n.name and n.resolve()!=a.output.resolve())
if a.compare: images=[n for n in images if (a.compare/n.name).is_file()]
if not images: raise SystemExit('No matching images')
width,height=380,235
cols=max(1,a.columns)
rows=(len(images)+cols-1)//cols
canvas=Image.new('RGB',(cols*width*(2 if a.compare else 1),rows*height),'#141b22')
d=ImageDraw.Draw(canvas)
for i,path in enumerate(images):
    for j,f in enumerate([path]+([a.compare/path.name] if a.compare else [])):
        x=(i % cols * (2 if a.compare else 1)+j)*width
        y=i//cols*height
        if f.is_file():
            with Image.open(f) as image:
                thumb=ImageOps.contain(image.convert('RGB'),(width-8,height-25))
                canvas.paste(thumb,(x+(width-thumb.width)//2,y+2))
        d.text((x+8,y+height-21),(('AVANT ' if j==0 else 'APRES ') if a.compare else '')+path.stem,fill='#e8f2f7')
canvas.save(a.output)
