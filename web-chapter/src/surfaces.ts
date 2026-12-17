import * as T from 'three'

// One atlas per kit, shared by its skinned body and hair. Project in bind space
// before skinning so the print deforms with the shirt and survives left foot mirroring.
export function kitMaterial(index:number, number:number, mirrored:boolean) {
 const c=document.createElement('canvas')
 c.width=512;c.height=512
 const ctx=c.getContext('2d')!
 ctx.fillStyle='#ffffff'
 ctx.textAlign='center'
 ctx.textBaseline='middle'
 ctx.font='700 183px "Barlow Condensed",sans-serif'
 ctx.fillText(String(number),128,141,203)
 ctx.font='700 23px "Barlow Condensed",sans-serif'
 ctx.fillText('S T P',128,45)
 ctx.font='700 102px "Barlow Condensed",sans-serif'
 ctx.fillText(String(number),384,163,120)
 const print=new T.CanvasTexture(c)
 print.anisotropy=2
 const material=new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.7})
 material.onBeforeCompile=shader=>{
  shader.uniforms.badge={value:print}
  shader.uniforms.sideSign={value:mirrored?-1:1}
  shader.uniforms.squad={value:index<3?1:0}
  shader.vertexShader='attribute float panel; varying vec4 stp;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\n stp=vec4(position,panel);')
  shader.fragmentShader=`
  varying vec4 stp;
  uniform sampler2D badge;
  uniform float squad;
  uniform float sideSign;
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 cloth=stp.xyz;
   float area=stp.w;
   bool shirt=abs(area-3.)<.1;
   bool skin=abs(area-1.)<.1;
   bool hair=abs(area-2.)<.1;
   bool boot=abs(area-6.)<.1;
   float detail=1.-smoothstep(.004,.023,fwidth(cloth.y));
   float weave=sin(cloth.y*980.)*cos((cloth.x+cloth.z*.48)*840.)*.045;
   if(shirt){
    float shoulder=smoothstep(1.235,1.355,cloth.y);
    float stripe=1.-smoothstep(.0051,.011,abs((cloth.y-1.17)-abs(cloth.x)*mix(-.27,.34,squad)));
    float rib=cos(158.*(abs(cloth.x)*.6-cloth.y+cloth.z*.21));
    vec3 dyed=diffuseColor.rgb;
    float shoulderDark=1.-smoothstep(.133,.184,abs(cloth.x))*.22;
    float band=1.-smoothstep(.009,.013,abs((cloth.y-1.208)-abs(cloth.x)*mix(-.27,.34,squad)));
    diffuseColor.rgb=dyed*(.87+.19*shoulder+.058*detail*rib+weave*detail)*shoulderDark;
    if(cloth.z>0.) {
      diffuseColor.rgb=mix(diffuseColor.rgb,dyed*1.35+.017,band*.62);
      diffuseColor.rgb+=stripe*.019;
    }
    if(abs(cloth.x)<.141 && abs(cloth.z)>.056){
      vec2 uv=vec2(.5+cloth.x*sideSign*sign(cloth.z)/.31,(cloth.y-1.026)/.31);
      uv.x=uv.x*.5+(cloth.z>0.?.5:0.);
      if(uv.y>=0.&&uv.y<=1.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.96,.91),texture2D(badge,uv).a);
    }
    if(abs(cloth.x)>.16&&cloth.y<1.212){
     float cuff=1.-smoothstep(.003,.005,abs(cloth.y-1.164));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.89,.76),cuff*.86);
    }
   }else if(skin){
    float blush=exp(-pow(abs(abs(cloth.x)-.048)*49.,2.)-pow(abs(cloth.y-1.494)*48.,2.))*step(.035,cloth.z);
    diffuseColor.rgb*=vec3(1.+.12*blush,1.-.045*blush,1.-.032*blush);
    float lips=(1.-smoothstep(.6,1.08,length((cloth.xy-vec2(0.,1.439))*vec2(42.,170.))))*step(.089,cloth.z);
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.09,.65,.76),lips);
   }else if(hair){
    diffuseColor.rgb*=1.1+detail*.14*sin(680.*(cloth.x+.3*cloth.y+cloth.z));
   }
  `)
  .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=skin?.59:(boot?.38:(hair?.73:(shirt?.69+detail*weave:.83)));
  `)
  .replace('#include <opaque_fragment>',`
   // Soft warm edge and skylight bounce keep faces readable against the fence.
   float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   float rim=max(0.,dot(normal,vec3(-.69,.67,.22)));
   outgoingLight+=vec3(1.,.75,.48)*edge*rim*(hair?.105:.168);
   if(skin)outgoingLight+=diffuseColor.rgb*vec3(.13,.085,.075);
   #include <opaque_fragment>
  `)
 }
 return {material,print}
}
