import {readVerified} from './stp-engine/registry'
import {makeMotion,type Frame} from './motion'
import {kitMaterial} from './surfaces'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'

let library: GLTF | undefined
let pending: Promise<void> | undefined
export function loadActors(training=false,expectedHash?:string): Promise<void> {
  const loader=new GLTFLoader()
  return pending ??= (expectedHash
    ? readVerified('actors/conduite.glb',expectedHash,2_000_000).then(bytes=>loader.parseAsync(bytes,'/'))
    : loader.loadAsync(import.meta.env.BASE_URL+(training?'actors/conduite.glb':'actors/joueurs.glb')))
    .then(file => { library=file })
    .catch(error => { pending=undefined; throw error })
}

export const skins = [0xf1c7a5,0xc9875f,0x8a573e,0x4e3128]
export const cuts = ['Très court','Waves','Boucles hautes','Dreads courtes','Tresses','Mi-longs']
export const shades = [0x322830,0x684636,0xe9c687,0xf2eee3,0xba6046]
export type Look = {
  footwork?:boolean; training?:boolean; skin?: number; hair?: number; hairColor?: number
  left?: boolean; shirt?: number; shorts?: number; number?: number
}
export type Actor = {
  root: THREE.Group
  update: (dt:number,speed:number,action?:string,turn?:number,actionTime?:number,frame?:Frame) => void
  feet:THREE.Vector3[]
  supportSide?:()=>1|-1|0
  gaitPhase?:()=>number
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
export function createActor(index:number,look:Look={}): Actor {
  if(!library) throw new Error('Appeler loadActors() avant createActor()')
  const [tone,style,color,kit,bottom,boots,num,width,height]=cast[index]??cast[0]
  const skin=skins[look.skin??tone]??skins[1]
  const shirt=look.shirt??kit
  const trim=index===0?0xffffff:index>=6?0x132444:index<3?0x90d6ff:0xffe6af
  const palette=[0xffffff,skin,look.hairColor??shades[color],shirt,look.shorts??bottom,
    trim,look.training?0xff6226:boots,index===0?0xffffff:shirt,index>=6?0xf9f8ef:skin,0x151a2e,look.training?0x20243b:0xeeeae0].map(c=>new THREE.Color(c))
  const model=clone(library.scene) as THREE.Group
  const root=new THREE.Group()
  model.scale.set(width,height,width)
  root.add(model)
  const keep='Coiffure'+(look.hair??style)
  const {material,print}=kitMaterial(index,look.number??num,!!look.left)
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
    if(look.training&&mesh.name==='Quartier'){
      // Sculpt in bind space to preserve skin weights and the ankle contact points.
      const pos=geo.getAttribute('position')
      const bell=(u:number)=>Math.exp(-u*u)
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),sg=Math.sign(x)
        if(y>.11&&y<.786){
          const thigh=bell((y-.57)/.092),calf=bell((y-.294)/.069)
          const axis=sg*.087,outer=(x-axis)*sg
          const shape=1+.12*thigh+.075*calf+.052*bell((y-.474)/.034)
          const quad=bell((outer+.027)/.027)*bell((y-.525)/.036)*Math.max(0,z)
          pos.setXYZ(i,axis+(x-axis)*shape,y,z*(1+.085*thigh)+.11*quad-.008*calf*Number(z<0))
        }else if(y>1.04&&y<1.36){
          const shoulder=bell((y-1.265)/.08)
          pos.setXYZ(i,x*(1+.046*shoulder),y,z*(1+.065*shoulder))
        }
      }
      geo.computeVertexNormals()
    }
    const source=geo.getAttribute('color')
    const colors=new THREE.BufferAttribute(new Float32Array(source.count*3),3)
    const panels=new THREE.BufferAttribute(new Float32Array(source.count),1)
    const c=new THREE.Color()
    for(let i=0;i<source.count;i++) {
      const id=Math.round(255*source.getW(i))
      panels.setX(i,id)
      c.setRGB(source.getX(i),source.getY(i),source.getZ(i),THREE.SRGBColorSpace)
      c.multiply(palette[id])
      colors.setXYZ(i,c.r,c.g,c.b)
    }
    geo.setAttribute('color',colors)
    geo.setAttribute('panel',panels)
    mesh.geometry=geo
    mesh.material=material
    mesh.castShadow=true
    mesh.receiveShadow=true
    // Include bent knees and arm extensions without recomputing the CPU skin bounds.
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.87,0),1.25)
  }
  if(look.left)model.scale.x*=-1
  const motion=makeMotion(model,root,library.animations,index,!!look.footwork)
  return {root,update:motion.update,feet:motion.legs.map(l=>l.world),gaitPhase:motion.gaitPhase,supportSide:()=>motion.legs[0].support?1:motion.legs[1].support?-1:0,dispose:()=>{
    motion.dispose()
    print.dispose()
    geometries.forEach(geo=>geo.dispose())
    skeletons.forEach(skeleton=>skeleton.dispose())
    material.dispose()
    root.removeFromParent()
  }}
}
