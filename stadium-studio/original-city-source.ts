import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Handrails, doors, window reveals and street props are instanced by shape.
type Point = [number, number, number]
class Batch {
  local = new T.Object3D()
  parts: Array<[T.Matrix4,T.Color]> = []
  add(position:Point,scale:Point,color:number,rotation:number|T.Quaternion=0){
    const obj=this.local
    obj.position.set(...position)
    obj.scale.set(...scale)
    if(typeof rotation==='number')obj.rotation.set(0,rotation,0)
    else obj.quaternion.copy(rotation)
    obj.updateMatrix()
    this.parts.push([obj.matrix.clone(),new T.Color(color)])
  }
  emit(scene:T.Scene,geo:T.BufferGeometry,mat:T.Material,name:string){
    const mesh=new T.InstancedMesh(geo,mat,this.parts.length)
    this.parts.forEach(([matrix,col],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,col)})
    mesh.name=name
    scene.add(mesh)
    return mesh
  }
}

function sky(scene:T.Scene) {
  const mesh=new T.Mesh(new T.SphereGeometry(88,36,22),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;void main(){dir=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 n=normalize(dir);float y=max(n.y,0.);
        float d=distance(n,normalize(vec3(-.25,.25,-1.)));
        vec3 col=mix(vec3(1.,.66,.35),vec3(.16,.34,.57),smoothstep(.0,.68,y));
        vec2 p=n.xz*vec2(1.7,3.)/(y+.17);
        float cloud=noise(p)*.56+noise(p*2.7)*.29+noise(p*6.2)*.15;
        col=mix(col,vec3(1.,.79,.61),smoothstep(.49,.81,cloud)*.68);
        col+=vec3(1.,.56,.19)*(.13/(d+.06)+2.*(1.-smoothstep(.021,.026,d)));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  mesh.renderOrder=-10
  mesh.name='Fin de journée'
  scene.add(mesh)
}

function lattice(diamond:boolean){
  const c=document.createElement('canvas')
  c.width=c.height=256
  const p=c.getContext('2d')!
  p.strokeStyle='#ffffff'
  p.lineWidth=diamond?2.1:3.9
  p.beginPath()
  for(let i=-256;i<=512;i+=64){
    if(diamond){p.moveTo(i,0);p.lineTo(i+256,256);p.moveTo(i,0);p.lineTo(i-256,256)}
    else{p.moveTo(i,0);p.lineTo(i,256);p.moveTo(0,i);p.lineTo(256,i)}
  }
  p.stroke()
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return map
}

class Panels {
  vertices:number[]=[]
  uv:number[]=[]
  triangles:number[]=[]
  add(a:Point,b:Point,c:Point,d:Point,w:number,h:number,start=0){
    const i=this.vertices.length/3
    this.vertices.push(...a,...b,...c,...d)
    this.uv.push(start,0,start+w,0,start+w,h,start,h)
    this.triangles.push(i,i+1,i+2,i,i+2,i+3)
  }
  show(scene:T.Scene,map:T.Texture,color:number,opacity:number,name:string){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geo.setIndex(this.triangles)
    const mat=new T.MeshBasicMaterial({map,color,transparent:opacity<1,opacity,side:T.DoubleSide,depthWrite:opacity===1})
    mat.forceSinglePass=true
    const mesh=new T.Mesh(geo,mat)
    mesh.name=name
    scene.add(mesh)
  }
}

export async function buildCity(scene:T.Scene,halfLength:number,halfWidth:number,goalHalfWidth:number,goalHeight:number):Promise<void>{
  const loader=new T.TextureLoader()
  const tex=async(name:string)=>{
    const map=await loader.loadAsync(import.meta.env.BASE_URL+'original-city/'+name+'.webp')
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    return map
  }
  const [bitume,facades,tree,cityCar]=await Promise.all([
    tex('bitume'),tex('facades'),tex('platane'),
    new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'original-city/citadine.glb')
  ])
  let seed=1812
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const L=halfLength,W=halfWidth,G=goalHalfWidth,H=goalHeight
  const dusk=0xf0c491
  scene.background=new T.Color(dusk)
  scene.fog=new T.FogExp2(0xe4c6a9,.0135)
  sky(scene)
  scene.add(new T.HemisphereLight(0xfffaff,0xccc6c9,1.86))
  const sun=new T.DirectionalLight(0xffd697,2.52)
  sun.position.set(-23,23,-19)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-19,right:19,top:15,bottom:-15,near:1,far:72})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00042
  sun.shadow.normalBias=.018
  scene.add(sun)
  const pitch=new T.Mesh(new T.PlaneGeometry(2*L+1.6,2*W+1.6),
    new T.MeshLambertMaterial({map:bitume,color:0xe9f9ff}))
  pitch.rotation.x=-Math.PI/2
  pitch.receiveShadow=true
  pitch.name='City • bitume'
  scene.add(pitch)
  const boxes=new Batch(),poles=new Batch(),leaves=new Batch(),cars=new Batch()
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=0)=>boxes.add([x,y,z],[w,h,d],c,r)
  const pipe=(a:Point,b:Point,r:number,c:number)=>{
    const u=new T.Vector3(...a),v=new T.Vector3(...b)
    const delta=v.clone().sub(u)
    poles.add(u.lerp(v,.5).toArray(),[r,delta.length(),r],c,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()))
  }
  const fence=new Panels(),nets=new Panels(),windows=new Panels()
  const ink=0x202c37,rail=0x354854,cream=0xfff9df
  box(0,-.165,0,110,.25,110,0x353942)
  // Drainage strip, flagstones and low benches along the spectator side.
  for(let i=-16;i<=16;i++){
    for(let j=0;j<4;j++)box(i,-.015,W+1.19+j*.71,.989,.04,.696,[0x777171,0x76706f,0x736d6b][(i+16+j)%3])
    box(i,.016,W+.88,.96,.04,.105,ink)
  }
  for(const x of [-12,-5,5,12]){
    for(let k=0;k<4;k++)box(x,.45,W+2.7+k*.105,2.4,.07,.092,0x87523b)
    for(const dir of [-1,1])box(x+dir*.94,.22,W+2.85,.1,.44,.38,ink)
  }
  box(0,-.12,-W-7,100,.25,5.5,0x3d4551)
  for(let i=-14;i<=14;i++)box(i*3.1,.015,-W-7,1.53,.014,.1,0xb8b4a7)
  const line=(x:number,z:number,X:number,Z:number,height:number)=>{
    const distance=Math.hypot(X-x,Z-z),len=Math.round(distance/2)
    const angle=Math.atan2(z-Z,X-x)
    for(let i=0;i<=len;i++){
      const u=x+(X-x)*i/len,v=z+(Z-z)*i/len
      box(u,height/2,v,.067,height+.09,.07,rail)
      box(u,.33,v,.12,.66,.125,ink)
    }
    for(const j of [.06,.46,height])box((x+X)/2,j,(z+Z)/2,distance,.054,.052,rail,angle)
    box((x+X)/2,.23,(z+Z)/2,distance,.44,.047,0x455765,angle)
    fence.add([x,0,z],[X,0,Z],[X,height,Z],[x,height,z],distance/.61,height/.61)
  }
  // The spectator touchline stays low to keep the ball visible at the edge.
  line(-L-.26,-W-.28,L+.26,-W-.28,3.54)
  box(0,.036,W+.38,2*L+.6,.08,.18,rail)
  for(let i=-16;i<17;i++)box(i,.06,W+.69,.88,.13,.21,0x969187)
  for(const s of [-1,1]){
    const x=s*L,post=x+.04*s,back=x+1.34*s
    line(x+.26*s,-W-.28,x+.26*s,-G-.075,4.27)
    line(x+.26*s,G+.075,x+.26*s,W+.28,4.27)
    line(back+.17*s,-G-.075,back+.17*s,G+.075,4.27)
    box((post+back)/2,-.019,0,1.47,.032,G*2,0x544249)
    for(const sign of [-1,1]){
      const z=G*sign
      pipe([post,0,z],[post,H,z],.068,cream)
      pipe([post,.07,z],[back,.07,z],.044,cream)
      pipe([post,H,z],[back,H-.5,z],.04,cream)
      pipe([back,H-.5,z],[back,.07,z],.045,cream)
      nets.add([post,0,z],[back,0,z],[back,H-.5,z],[post,H,z],2.7,4.5)
      const edge=sign*(G+.075)
      fence.add([x+.26*s,0,edge],[back+.17*s,0,edge],[back+.17*s,4.27,edge],[x+.26*s,4.27,edge],2.3,7.05)
      pipe([x+.26*s,4.27,edge],[back+.17*s,4.27,edge],.036,rail)
    }
    for (const [px,y,r] of [[post,H,.068],[back,H-.5,.043],[back,.07,.043]]) pipe([px,y,-G],[px,y,G],r,cream)
    nets.add([back,0,-G],[back,0,G],[back,H-.5,G],[back,H-.5,-G],4.6*G,3.4)
    nets.add([post,H,-G],[post,H,G],[back,H-.5,G],[back,H-.5,-G],4.6*G,3.1)
  }
  fence.show(scene,lattice(true),ink,.73,'Grillages')
  nets.show(scene,lattice(false),cream,.96,'Filets')
  // French slab blocks: six-storey bays with projecting balcony slabs, guardrails,
  // striped shutter bays, service risers, chimney stacks and television aerials.
  function block(x:number,z:number,cols:number,levels:number,facing:number,type:number){
    const h=levels*2.94,w=cols*8.46,co=Math.cos(facing),si=Math.sin(facing)
    const at=(u:number,y:number,v:number):Point=>[x+co*u+si*v,y,z-si*u+co*v]
    function part(u:number,y:number,v:number,a:number,b:number,d:number,color:number){
      box(...at(u,y,v),a,b,d,color,facing)
    }
    const paint=[0xaf9e92,0xd4c0a3,0xce8364][type]
    part(0,h/2,-5.1,w,h,10.15,paint)
    part(0,h+.14,-5,w+.37,.32,10.6,0x555662)
    part(-w*.24,h+1,-4,4.2,1.8,4,0x80776f)
    for(let j=0;j<4;j++){
      const u=(rand()-.5)*w
      part(u,h+.91,-2,1.08,1.74,1.1,0x706966)
      part(u,h+1.95,-2,.53,.42,.51,ink)
      if(j%2===0){
        part(u,h+2.35,-2,.035,3.9,.04,ink)
        for(let n=0;n<3;n++)part(u,h+4-.31*n,-2,1.4-n*.23,.035,.038,ink)
      }
    }
    for(let j=0;j<cols;j++){
      const a=j*8.46-w/2,b=a+8.46
      windows.add(at(a,0,0),at(b,0,0),at(b,h,0),at(a,h,0),.33,Math.min(1,levels/6),type/3+.001)
      part(a+.075,h/2,.095,.15,h,.18,0x78675d)
      if((j+type)%2===0){
        for(let k=1;k<levels;k++){
          const base=k*2.94,u=a+4.25
          part(u,base,.65,5.39,.21,1.35,0xc0ad99)
          part(u,base+.58,1.25,5.32,.82,.078,k%3?0x52636c:0x9e6953)
          part(u,base+1.14,1.25,5.39,.051,.08,ink)
          for(const d of [-1,1])part(u+d*2.66,base+.59,.66,.09,1.11,1.22,0x647177)
          if(rand()>.36)part(u+rand()*2-1,base+.81,1.32,.9,.72,.07,rand()>.45?0xcdc0ac:0x803839)
        }
      }
      part(a+4.2,1.27,.12,3,2.55,.18,0x243044)
      part(a+4.2,2.65,.53,4,.18,1.3,0xa29990)
    }
  }
  block(-23,-24,3,6,.17,0)
  block(16,-26,4,6,-.13,1)
  block(-2,-49,5,4,0,2)
  block(-29,-1,3,5,1.53,1)
  block(29,-2,3,6,-1.58,2)
  block(41,-37,4,5,-.4,0)
  block(-38,-43,3,5,.3,1)
  windows.show(scene,facades,0xffffff,1,'Façades')
  const treeAt=(x:number,z:number,h:number)=>{
    for(let i=0;i<2;i++)leaves.add([x,h/2,z],[h*.83,h,1],i?0xb7af9c:0xd9c38b,Math.PI*.5*i+.14*rand()+.39)
    box(x,-.027,z,1.55,.04,1.55,0x232435,.05)
  }
  for(const x of [-21,-13,-10,0,9,15,21]) treeAt(x,-W-2.9,8+rand()*4)
  for(const x of [-22,22]) for(const z of [-7,1,7,17])treeAt(x,z,9+rand()*4)
  for(let i=0;i<11;i++){
    const x=i*4.85-24,z=-W-8.64
    const paint=[0x8292a9,0xc4bda9,0x384353,0x9c433b,0x202b3c][Math.floor(rand()*5)]
    if(i===2||i===6||i===9)continue
    cars.add([x,0,z],[1,1,1],paint,i%2?Math.PI:0)
    box(x,.02,z,4.04,.01,1.91,0x282f3a)
  }
  for(const x of [-14,6,14]){
    const z=-W-1.18
    pipe([x,0,z],[x,7.6,z],.076,rail)
    box(x,.46,z,.23,.91,.23,ink)
    box(x,7.48,z,1.2,.39,.39,ink)
    for(const s of [-1,1])box(x+.28*s,7.49,z+.198,.49,.25,.016,0xe6d6ad)
  }
  for(const x of [-8,3,12]){
    const z=-W-1.65
    for(const s of [-1,1])box(x+.84*s,.22,z,.13,.48,.46,rail)
    for(let i=0;i<4;i++)box(x,.5,z-.23+.145*i,2.3,.092,.127,0x91512f)
    box(x,.78,z-.29,2.3,.35,.08,0xa36341)
    box(x+1.7,.39,z,.58,.75,.49,0x264445)
    box(x+1.7,.75,z,.61,.09,.54,ink)
    box(x,-.024,z,2.45,.025,.78,0x323441)
  }
  const car=cityCar.scene.getObjectByName('Citadine') as T.Mesh
  cars.emit(scene,car.geometry,car.material as T.Material,'Rue • stationnement')
  leaves.emit(scene,new T.PlaneGeometry(),new T.MeshBasicMaterial({map:tree,alphaTest:.39,side:T.DoubleSide}),'Platanes')
  boxes.emit(scene,new T.BoxGeometry(),new T.MeshLambertMaterial(),'Quartier')
  poles.emit(scene,new T.CylinderGeometry(1,1,1,10),new T.MeshLambertMaterial(),'Mâts et cages')
}
