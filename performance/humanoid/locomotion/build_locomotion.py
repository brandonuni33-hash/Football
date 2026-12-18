"""Run in Blender 4.3 on Yanis-Studio-05.blend, with this folder as working directory."""
import os,json,bpy
for path in ['data.json','d6.json','Yanis-Locomotion-06.blend']:
 if os.path.exists(path):raise FileExistsError(path)
open('data.json','w').write(bpy.data.texts['STP • Clips.json'].as_string())
exec(open('locomotion.py').read())
exec(bpy.data.texts['stp_standard.py'].as_string())
catalogue=audit()
assert len(catalogue['clips'])==55
json.dump(catalogue,open('d6.json','w'),ensure_ascii=False)
text('STP • Locomotion.json',json.dumps(meta,ensure_ascii=False))
exec(open('finalize.py').read())
