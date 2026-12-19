import type {VerticalFrame} from './vertical-appuis'
import type {Side} from './contact-target'
// Astra Yanis Studio 05 • « STP • Feinte droite puis gauche », frames 1–33.
// Evaluated Blender Foot.L / Foot.R after rig constraints, relative to Hips on X/Z.
// Coordinates are metres, glTF y-up. The Lab owns the independent root and ball.
const keys=[[0.071,0,-0.015],[-0.147,0,-0.036],[0.0493,0,-0.015],[-0.1687,0,-0.036],[0.0616,0,-0.0197],[-0.1678,0.0104,-0.0364],[0.1048,0,-0.0308],[-0.1939,0.0567,-0.0215],[0.164,0,-0.0442],[-0.2184,0.035,-0.0035],[0.236,0,-0.0553],[-0.187,0,0.0007],[0.2834,0.0188,-0.0476],[-0.1396,0,-0.004],[0.3388,0.0546,-0.0146],[-0.1332,0,-0.0083],[0.3729,0.0771,0.0235],[-0.2041,0,-0.0364],[0.3643,0.0321,0.0536],[-0.3244,0.0446,-0.0427],[0.277,0,0.0518],[-0.4485,0.0619,-0.0652],[0.1673,0,0.036],[-0.4635,0.0869,-0.0843],[0.098,0,0.0348],[-0.396,0.0919,-0.0825],[0.0688,0,0.0269],[-0.2923,0.0496,-0.0762],[0.054,0,0.0156],[-0.2191,0.0069,-0.0726],[0.0399,0,0.0054],[-0.2201,0,-0.0806],[0.028,0,0.001],[-0.232,0,-0.085]] as const
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(x,hi))
const ease=(x:number)=>{const a=clamp(x,0,1);return a*a*(3-2*a)}
type Foot={x:number;y:number;z:number;yaw:number;planted:boolean}
const foot=():Foot=>({x:0,y:.081,z:0,yaw:0,planted:true})
export class AstraFeintSteps{
 readonly frame:VerticalFrame={weight:0,phase:0,beats:0,swing:-1,load:0,feet:[foot(),foot()]}
 private anchors:[Foot,Foot]=[foot(),foot()]
 private values=[0,0]
 constructor(private continuous=false){}
 private active=false
 private previousSwing:Side=-1
 reset(){this.active=false;this.frame.weight=0}
 start(feet:readonly {x:number;y:number;z:number}[],yaw:number){
  this.active=true;this.frame.beats=0;this.frame.weight=this.frame.load=0
  for(let i=0;i<2;i++){const f=feet[i],a=this.anchors[i];a.x=f.x;a.z=f.z;a.y=.081;a.yaw=yaw+(i===0?.08:-.08);a.planted=true}
 }
 pose(phase:number,mirror:boolean,age:number,px:number,pz:number,yaw:number,side:Side,ballX:number,ballZ:number){
  if(!this.active)return
  const p=clamp(phase,0,1)*16,j=Math.min(15,Math.floor(p)),a=p-j,c=Math.cos(yaw),s=Math.sin(yaw)
  const o=this.frame
  for(let i=0;i<2;i++){
   const k=i===0?1:-1, source=mirror?1-i:i,l=keys[j*2+source],r=keys[(j+1)*2+source]
   const read=(n:0|1|2)=>l[n]+(r[n]-l[n])*a
   this.values[i]=read(1)
   const f=o.feet[i],anchor=this.anchors[i],lift=read(1)
   if(lift>.009){
    const shift=clamp((mirror?-1:1)*read(0)*k,.088,.29),z=clamp(read(2)+.09,-.17,.23)
    const into=this.continuous?ease(lift/.065):1
    f.x=anchor.x+(px+c*k*shift+s*z-anchor.x)*into
    f.z=anchor.z+(pz-s*k*shift+c*z-anchor.z)*into
    // A feint is a step around the ball, never an intentional kick.
    const dx=f.x-ballX,dz=f.z-ballZ,dist=Math.hypot(dx,dz)
    if(dist<.195){const widen=clamp((.195-dist)*.72,0,.065);f.x+=c*k*widen;f.z-=s*k*widen}
    f.y=.081+Math.min(.101,lift*.91);f.yaw=yaw+k*.18;f.planted=false
    anchor.x=f.x;anchor.z=f.z;anchor.yaw=f.yaw
   }else{
    f.x=anchor.x;f.z=anchor.z;f.y=.081;f.yaw=anchor.yaw;f.planted=true
   }
  }
  o.swing=this.values[0]>this.values[1]?1:this.values[1]>.009?-1:side
  if(o.swing!==this.previousSwing){o.beats++;this.previousSwing=o.swing}
  o.phase=phase;o.weight=.96*ease(age/.039)*(1-ease((age-.245)/.055))
  const pressure=-o.swing*.48*o.weight
  o.load=this.continuous?o.load+(pressure-o.load)*.47:pressure
  return o
 }
}
