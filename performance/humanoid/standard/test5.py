import bpy
exec(bpy.data.texts['stp_standard.py'].as_string())
assert bpy.context.scene['STP_reference']==sig(bpy.data.actions[FEINT])
D=json.loads(bpy.data.texts['STP • Clips.json'].as_string())
for c in D['clips']:
 assert sig(bpy.data.actions[c['name']])==c['hash']
 assert bpy.ops.stp.inspect_clip(clip=c['name'])=={'FINISHED'}
 for key,(ob,_) in BALLS.items():assert bpy.data.objects[ob].hide_get()==(key!=c['name'])
for flag in (True,False):bpy.ops.stp.review_speed(slow=flag)
print('OK',len(D['clips']),bpy.context.scene.render.fps_base)
