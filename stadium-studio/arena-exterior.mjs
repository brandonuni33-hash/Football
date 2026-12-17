import * as T from 'three';

const Y=new T.Vector3(0,1,0), point=(x,y,z)=>new T.Vector3(x,y,z);
const stone='#c6c5ba', tread='#d9dbd2', white='#f4f3e9', concrete='#aaa497';

// Repeated frames, stair treads and pylons use one draw call per primitive.
export function addArenaExterior(root,p,{kind,outerX:X,outerZ:Z,topY:H,detail=p.detail}={}){
 const id=p.id;
 if(!['bordeaux','milan','london','dortmund'].includes(id)||![X,Z,H].every(Number.isFinite)||Math.min(X,Z,H)<=0)return null;
 const layer=new T.Group();layer.name='Architecture extérieure · '+id;root.add(layer);
 const cubes=[], tubes=[];
 const add=(arr,pos,scale,colour,rotation)=>arr.push({pos,scale,colour,rotation});
 const box=(x,y,z,w,h,d,c,rotation)=>add(cubes,point(x,y,z),point(w,h,d),c,rotation);
 const beam=(a,b,width,c,radial=false)=>{
  const d=b.clone().sub(a); if(d.lengthSq()<1e-8)return;
  add(radial?tubes:cubes,a.clone().addScaledVector(d,.5),point(width,d.length(),width),c,new T.Quaternion().setFromUnitVectors(Y,d.normalize()));
 };
 const column=(x,y,z,r,h,c)=>add(tubes,point(x,y,z),point(r,h,r),c);
 const arch=(curve,r,c,segments)=>{let a=curve(0);for(let i=1;i<=segments;i++){const b=curve(i/segments);beam(a,b,r,c,true);a=b;}};
 if(id==='bordeaux'){
  // White woodland colonnade, continuous horizontal canopy and broad public stairs.
  const floor=Math.min(5.2,H*.19),top=H+1.1, x0=X+3.1,z0=Z+3.1;
  // Only render the access plinth around the envelope, never a slab spanning the pitch.
  for(const s of [-1,1]){
   box(0,floor-.35,s*(Z+2.6),2*x0,.5,5.25,stone);
   box(s*(X+2.6),floor-.35,0,5.25,.5,2*Z,stone);
   box(0,top-.10,s*(Z+2.5),2*(x0+1),.38,4.2,white);
   box(s*(X+2.5),top-.10,0,4.2,.38,2*(Z+.4),white);
   const count=detail==='low'?17:29;
   for(let i=0;i<count;i++){
    const u=(i/(count-1)-.5)*1.95;
    column(u*X,top/2,s*(Z+2.05),.18,top,white);
    if(i>0&&i<count-1&&i%2===0)column((u+.024)*X,top/2,s*(Z+3.9),.145,top,white);
    if(i%2===0)column(s*(X+3.2),top/2,u*Z,.19,top,white);
   }
   const steps=detail==='low'?9:20,run=13,span=Math.min(2*X*.72,110);
   for(let j=0;j<steps;j++){
    const h=floor*(j+1)/steps,d=run/steps;
    box(0,h/2,s*(z0+run-(j+.5)*d),span,h,d+.015,j%2?tread:stone);
   }
   for(const f of [-1,1]){
    const x=f*span*.33;
    beam(point(x,.85,s*(z0+run)),point(x,floor+.85,s*z0),.052,'#9b9d93',true);
    for(let i=0;i<5;i++){const t=i/4;column(x,floor*t+.44,s*(z0+run*(1-t)),.045,.88,'#9b9d93');}
   }
  }
 }else if(id==='milan'){
  // Major corner cores wrapped by exposed helical ramps; red steel lattice above roof.
  const towerY=H+4.4, radius=5.1;
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const x=sx*(X+2.5),z=sz*(Z+2.5);
   column(x,towerY/2,z,3.8,towerY,concrete);
   column(x,towerY+.12,z,5.45,.42,stone);
   const n=detail==='low'?56:100,turns=Math.max(2,Math.round(towerY/10)),rise=towerY-1;
   const helix=(t,radiusOffset=0,yOffset=0)=>{const a=t*Math.PI*2*turns;return point(x+(radius+radiusOffset)*Math.cos(a),.45+t*rise+yOffset,z+(radius+radiusOffset)*Math.sin(a));};
   for(let i=0;i<n;i++){
    const a=helix(i/n),b=helix((i+1)/n),m=a.clone().lerp(b,.5);
    const heading=Math.atan2(-(b.z-a.z),b.x-a.x);
    box(m.x,m.y,m.z,a.distanceTo(b)*1.12,.33,2.4,i%2?stone:concrete,new T.Quaternion().setFromAxisAngle(Y,heading));
    beam(helix(i/n,1.08,1.02),helix((i+1)/n,1.08,1.02),.085,'#655f56',true);
    if(!(i%3)){const q=helix(i/n,1.08);column(q.x,q.y+.49,q.z,.055,1,'#655f56');}
   }
  }
  for(const sz of [-1,1]){
   const z=sz*(Z-2.2),low=H+1.6,high=H+5.1,w=X+2.2,n=18;
   beam(point(-w,low,z),point(w,low,z),.38,'#8e2928');
   beam(point(-w,high,z),point(w,high,z),.52,'#b5352c');
   for(let i=0;i<n;i++){
    const a=-w+2*w*i/n,b=-w+2*w*(i+1)/n;
    beam(point(a,low,z),point(a,high,z),.24,'#a93228');
    beam(point(a,i%2?high:low,z),point(b,i%2?low:high,z),.24,'#b23931');
   }
  }
 }else if(id==='london'){
  // Tall slender tied arch, leaning away from the aperture, supported by sparse cable stays.
  const span=X+4.7,rise=Math.max(54,H*1.52), footing=Math.max(1,H*.15);
  const c=t=>{const h=Math.sin(Math.PI*t);return point((t*2-1)*span,footing+rise*h,-Z-1.6-15*h);};
  const n=detail==='low'?48:86;arch(c,.84,white,n);
  for(let i=0;i<=24;i++){
   const t=i/24,a=c(t);
   if(i%2===0&&i>1&&i<23)beam(a,point(a.x*.93,H+.2,-Z+1.1),.035,'#d7e1e1',true);
  }
  for(const s of [-1,1])box(s*span,footing/2,-Z-1.6,4.1,footing,4.3,stone);
 }else if(id==='dortmund'){
  // Paired yellow corner pylons slant outwards; thin stays tie them to the roof.
  const yellow='#e5b629';
  for(const sx of [-1,1])for(const sz of [-1,1])for(const t of [-1,1]){
   const x=sx*(X+1.3+t*4.3),z=sz*(Z+2.8-t*3.1);
   const low=point(x,0,z),tip=point(x+sx*2.7,H+13.8,z+sz*3.8);
   box(x,.34,z,2.4,.68,2.35,concrete);
   beam(low,tip,.72,yellow);
   for(const j of [0,1,2])beam(tip,point(sx*(X-6-j*4),H+.25,sz*(Z-6+j*2)),.065,'#765c2e',true);
  }
 }
 const mat=new T.MeshStandardMaterial({roughness:.82});
 const batches=[[cubes,new T.BoxGeometry(),'Plateformes, marches et charpentes'],[tubes,new T.CylinderGeometry(1,1,1,detail==='low'?6:9),'Colonnes, câbles et arches']];
 const matrix=new T.Matrix4(),rotation=new T.Quaternion();
 for(const [items,geometry,name] of batches){
  if(!items.length){geometry.dispose();continue;}
  const mesh=new T.InstancedMesh(geometry,mat,items.length);mesh.name=name;
  items.forEach((v,i)=>{mesh.setMatrixAt(i,matrix.compose(v.pos,v.rotation??rotation,v.scale));mesh.setColorAt(i,new T.Color(v.colour));});
  mesh.computeBoundingSphere();layer.add(mesh);
 }
 return layer;
}
