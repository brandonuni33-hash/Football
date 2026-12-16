import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'

let library: GLTF | undefined
let pending: Promise<void> | undefined
export function loadActors(): Promise<void> {
  return pending ??= new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'actors/joueurs.glb')
    .then(file => { library=file })
    .catch(error => { pending=undefined; throw error })
}

export const skins = [0xf1c7a5,0xc9875f,0x8a573e,0x4e3128]
export const cuts = ['Très court','Waves','Boucles hautes','Dreads courtes','Tresses','Mi-longs']
export const shades = [0x151515,0x4a2e25,0xd5b36b,0xe8e2d4,0xa95432]
export type Look = {
  skin?: number; hair?: number; hairColor?: number
  left?: boolean; shirt?: number; shorts?: number; number?: number
}
export type Actor = {
  root: THREE.Group
  update: (dt:number,speed:number,action?:string,turn?:number,actionTime?:number) => void
  dispose: () => void
}
// skin, hair, colour, shirt, shorts, boot, number, width, stature
const cast = [
  [1,1,0,0x165bd8,0x132246,0xf7fbf9,9,1,1],
  [3,3,0,0x2a89eb,0x101c3b,0xfe743b,7,.96,.976],
  [2,2,1,0x1648ba,0x173486,0xc4ed42,8,1.04,1.031],
  [1,0,0,0xf5381c,0x431723,0x141923,10,1.06,1.023],
  [0,5,1,0xe3262e,0x611528,0xf9feff,11,.95,.98],
  [3,4,0,0xff6034,0x301e2b,0x51f3b1,6,1,1],
  [1,2,0,0x00a079,0x103036,0xeaf0ff,1,1.035,1.04],
  [2,1,2,0xf8b12b,0x381a28,0x212531,1,1,1.06],
]
function numberPatch(number:number) {
  const canvas=document.createElement('canvas')
  canvas.width=128; canvas.height=128
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#fffcf1'; ctx.textAlign='center'; ctx.textBaseline='middle'
  ctx.font='900 114px Arial, sans-serif'
  ctx.fillText(String(number),64,67,109)
  const texture=new THREE.CanvasTexture(canvas)
  texture.colorSpace=THREE.SRGBColorSpace
  const patch=new THREE.Mesh(
    new THREE.PlaneGeometry(.17,.17),
    new THREE.MeshStandardMaterial({map:texture,alphaTest:.42,roughness:.9}),
  )
  patch.rotation.y=Math.PI
  patch.position.set(0,.026,-.118)
  return patch
}

export function createActor(index:number,look:Look={}): Actor {
  if(!library) throw new Error('Appeler loadActors() avant createActor()')
  const [tone,style,color,kit,bottom,boots,num,width,height]=cast[index]??cast[0]
  const skin=skins[look.skin??tone]??skins[1]
  const shirt=look.shirt??kit
  const trim=index===0?0xffffff:index>=6?0x132444:index<3?0x90d6ff:0xffe6af
  const palette=[0xffffff,skin,look.hairColor??shades[color],shirt,look.shorts??bottom,
    trim,boots,index===0?0xffffff:shirt,index>=6?0xf9f8ef:skin,0x151a2e,0xeeeae0].map(c=>new THREE.Color(c))
  const model=clone(library.scene) as THREE.Group
  const root=new THREE.Group()
  model.scale.set(width,height,width)
  root.add(model)
  const keep='Coiffure'+(look.hair??style)
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83})
  const geometries:THREE.BufferGeometry[]=[]
  const skeletons=new Set<THREE.Skeleton>()
  for(const mesh of [...model.children]) {
    if(!(mesh instanceof THREE.SkinnedMesh)) continue
    skeletons.add(mesh.skeleton)
    if(mesh.name!=='Quartier'&&mesh.name!==keep) { model.remove(mesh); continue }
    const geo=mesh.geometry.clone()
    // Adjust lower face, cheeks, chin and nose without altering skin weights.
    if(index>0&&mesh.name==='Quartier'){
      const pos=geo.getAttribute('position')
      const jaw=[0,-.055,.12,.08,-.105,.075,.03,.1][index]??0
      const nose=[0,.07,-.04,.04,.055,-.065,.01,.04][index]??0
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i)
        if(y<1.393||y>1.515||z<.016) continue
        const lower=1-THREE.MathUtils.smoothstep(y,1.438,1.515)
        const bridge=THREE.MathUtils.smoothstep(z,.098,.125)
        pos.setXYZ(i,x*(1+jaw*lower),y+jaw*.025*lower,z+bridge*nose*.095)
      }
      geo.computeVertexNormals()
    }
    geometries.push(geo)
    const source=geo.getAttribute('color')
    const colors=new THREE.BufferAttribute(new Float32Array(source.count*3),3)
    const c=new THREE.Color()
    for(let i=0;i<source.count;i++) {
      const id=Math.round(255*source.getW(i))
      c.setRGB(source.getX(i),source.getY(i),source.getZ(i),THREE.SRGBColorSpace)
      c.multiply(palette[id])
      colors.setXYZ(i,c.r,c.g,c.b)
    }
    geo.setAttribute('color',colors)
    mesh.geometry=geo
    mesh.material=material
    mesh.castShadow=true
    mesh.receiveShadow=true
    // Include bent knees and arm extensions without recomputing the CPU skin bounds.
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.87,0),1.25)
  }
  const patch=numberPatch(look.number??num)
  if(look.left){
    model.scale.x*=-1
    patch.scale.x*=-1
  }
  model.getObjectByName('chest')?.add(patch)
  const mixer=new THREE.AnimationMixer(model)
  const clips=Object.fromEntries(library.animations.map(clip=>[clip.name,mixer.clipAction(clip)]))
  const locomotion=['idle','walk','run','sprint','dribble']
  let cycle=index*.29
  let last='idle', current=clips.idle
  current.play()
  current.time=cycle
  const update:Actor['update']=(dt,speed,action='idle',turn=0,actionTime)=>{
    const moving=locomotion.includes(action)
    const stride=speed<.25?'idle':speed<2.1?'walk':speed<4.65?'run':'sprint'
    const key=(moving&&!(action==='dribble'&&speed>.65))?stride:(clips[action]?action:stride)
    const phaseChange=key!==last
    const oneShot=!moving&&key!=='shield'
    if(phaseChange) {
      const next=clips[key]
      const fade=oneShot ? .055 : .125
      current.fadeOut(fade)
      next.reset().setLoop(oneShot?THREE.LoopOnce:THREE.LoopRepeat,Infinity)
      next.clampWhenFinished=oneShot
      next.fadeIn(fade).play()
      current=next
      last=key
    }
    const duration=current.getClip().duration
    if(moving&&key!=='idle') {
      const stepsPerSec=key==='walk'?speed/1.53:key==='sprint'?speed/3.5:key==='dribble'?speed/2.42:speed/2.8
      cycle=(cycle+dt*THREE.MathUtils.clamp(stepsPerSec,.65,2.4))%1
      current.time=cycle*duration
      current.timeScale=0
    } else if(oneShot&&actionTime!==undefined) {
      current.time=Math.min(actionTime,duration)
      current.timeScale=0
    } else current.timeScale=1
    mixer.update(dt)
    model.rotation.z=THREE.MathUtils.damp(model.rotation.z,-turn*Math.min(.18,speed*.033),10,dt)
  }
  update(0,0)
  return {root,update,dispose:()=>{
    mixer.stopAllAction()
    mixer.uncacheRoot(model)
    geometries.forEach(geo=>geo.dispose())
    skeletons.forEach(skeleton=>skeleton.dispose())
    material.dispose()
    patch.geometry.dispose()
    patch.material.map?.dispose()
    patch.material.dispose()
    root.removeFromParent()
  }}
}
