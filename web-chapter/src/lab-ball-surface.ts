import * as T from 'three'

type Face={x:number;y:number;z:number;dark:boolean}
function footballFaces():Face[]{
  const golden=(1+Math.sqrt(5))/2
  const corners:T.Vector3[]=[]
  for(const a of [-1,1]) for(const b of [-1,1]) corners.push(
    new T.Vector3(0,a,b*golden),new T.Vector3(a,b*golden,0),new T.Vector3(b*golden,0,a))
  const faces:Face[]=corners.map(v=>{
    const {x,y,z}=v.clone().normalize(); return {x,y,z,dark:true}
  })
  // Each original icosahedron vertex becomes a pentagon; its 20 triangular
  // face normals seed the intervening hexagons on the inflated shell.
  for(let i=0;i<corners.length;i++) for(let j=i+1;j<corners.length;j++) for(let k=j+1;k<corners.length;k++){
    const a=corners[i],b=corners[j],c=corners[k]
    if([a.distanceToSquared(b),a.distanceToSquared(c),b.distanceToSquared(c)].every(d=>Math.abs(d-4)<1e-6)){
      const {x,y,z}=a.clone().add(b).add(c).normalize()
      faces.push({x,y,z,dark:false})
    }
  }
  return faces
}
/** Two small, mipmapped textures; no requests or extra draw calls. */
export function createLabBallMaterial():T.MeshStandardMaterial{
  const w=384,h=192,n=w*h
  const color=new Uint8Array(n*4),relief=new Uint8Array(n*4)
  const faces=footballFaces()
  let state=69511
  const smooth=(x:number)=>{const a=Math.max(0,Math.min(x,1));return a*a*(3-2*a)}
  for(let row=0;row<h;row++){
    const theta=Math.PI*(row+.5)/h,y=-Math.cos(theta),r=Math.sin(theta)
    for(let col=0;col<w;col++){
      const phi=2*Math.PI*(col+.5)/w,x=-r*Math.cos(phi),z=r*Math.sin(phi)
      let best=-Infinity,runner=-Infinity,dark=false
      for(const f of faces){
        const s=x*f.x+y*f.y+z*f.z-(f.dark?.017:0)
        if(s>best){runner=best;best=s;dark=f.dark}
        else if(s>runner)runner=s
      }
      state=(Math.imul(state,1664525)+1013904223)>>>0
      const grain=(state>>>24)/255-.5
      const seam=smooth((best-runner)/.013), bead=smooth((best-runner-.004)/.010)
      const white=[238,233,212],black=[36,42,45],cut=[79,78,67],base=dark?black:white
      const p=4*(row*w+col)
      for(let j=0;j<3;j++)color[p+j]=Math.round(cut[j]+(base[j]-cut[j])*seam+grain*(dark?8:11))
      color[p+3]=255
      const bump=Math.round(85+bead*85+grain*21)
      relief[p]=relief[p+1]=relief[p+2]=bump;relief[p+3]=255
    }
  }
  const texture=(data:Uint8Array,colorSpace:string)=>{
    const t=new T.DataTexture(data,w,h,T.RGBAFormat,T.UnsignedByteType)
    t.colorSpace=colorSpace;t.wrapS=T.RepeatWrapping
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
    t.needsUpdate=true
    return t
  }
  const map=texture(color,T.SRGBColorSpace),bumpMap=texture(relief,T.NoColorSpace)
  const material=new T.MeshStandardMaterial({name:'Ballon · cuir crème cousu',map,bumpMap,
     bumpScale:.007,roughness:.7,metalness:0})
  material.addEventListener('dispose',()=>{map.dispose();bumpMap.dispose()})
  return material
}
