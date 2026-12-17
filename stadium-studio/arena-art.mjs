import * as T from 'three';
import {addArenaExterior} from './arena-exterior.mjs';
import {beginArenaSeating} from './arena-seating.mjs';

// Visual studies, not survey drawings; exact dimensions remain editable in the studio.
export const arenaLooks=Object.freeze({
 marseille:{kind:'wave',corner:.93,rake:[25,33,35],wall:'#526b80',seat:'#80b4d8',cloth:['#e4edf0','#5e91b4','#d4e4eb','#26374c'],roof:'#e1e9ed',steel:'#849eaa'},
 bordeaux:{kind:'colonnade',corner:.73,rake:[23,31,34],wall:'#bfcbd0',seat:'#dbe3e7',cloth:['#cfd9dc','#65778b','#e2eceb','#344759'],roof:'#eef0ed',steel:'#a7bac3'},
 dortmund:{kind:'wall',corner:.36,rake:[24,36,37],wall:'#374044',seat:'#d8bb3d',cloth:['#f0d13e','#dac537','#303637','#a58b30'],roof:'#4b5355',steel:'#ad933c'},
 munich:{kind:'cushion',corner:1,rake:[24,30,34],wall:'#a0a9b0',seat:'#bb3c4e',cloth:['#c74357','#eeced0','#a93046','#512c44'],roof:'#dee2e6',steel:'#b1bec8'},
 milan:{kind:'tower',corner:.54,rake:[24,32,36],wall:'#92999b',seat:'#ac4943',cloth:['#9e454a','#e0a698','#253d51','#e8d2ba'],roof:'#b5babc',steel:'#973b36'},
 london:{kind:'arch',corner:.95,rake:[23,29,34],wall:'#84949c',seat:'#a24750',cloth:['#b4494c','#d2bab2','#4a4555','#d6d3cd'],roof:'#e3e7e8',steel:'#94a5ad'},
 madrid:{kind:'silver',corner:.84,rake:[25,33,37],wall:'#8a989f',seat:'#627e92',cloth:['#e0e5e9','#819aaf','#596477','#cad2d9'],roof:'#b9c9d1',steel:'#8eabb7'},
 barcelona:{kind:'historic',corner:1,rake:[23,31,34],wall:'#a09c91',seat:'#445c88',cloth:['#7e4757','#4b628c','#c48675','#30456f'],roof:'#8c8d8a',steel:'#77858b'},
 paris:{kind:'ribs',corner:.95,rake:[24,33,37],wall:'#7e8d99',seat:'#385982',cloth:['#45628b','#a04f56','#33425c','#cad5de'],roof:'#c3cdd5',steel:'#9fa9ae'},
 lisbon:{kind:'redarches',corner:1,rake:[24,31,34],wall:'#c0b9b6',seat:'#b93b47',cloth:['#c7484b','#8e293a','#ded3c6','#583a3c'],roof:'#e0d9d5',steel:'#b94e4a'},
 buenosaires:{kind:'horseshoe',corner:.28,rake:[28,39,41],wall:'#889195',seat:'#405a84',cloth:['#234e87','#e9c04d','#6078aa','#d9a742'],roof:'#788a9e',steel:'#a09559'}
});
export const isArenaStudy=id=>Object.hasOwn(arenaLooks,id);
const kNight=p=>p.time==='night';
const lerp=(a,b,t)=>a+(b-a)*t;
const PAINT=['#274f71','#1a746b','#b8dde3','#283342','#6876a9'];
const rnd=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
// Eight sections: four tangents plus four rounded corner arcs. Their indices stay stable
// as each row moves away from the grass, so roof, tiers, aisles and facade share the same plan.
export function arenaSection(X,Z,r,band,u){
 const a=X-r,b=Z-r;let x,z;
 if(band%2){
  const n=(band-1)/2, o=[[-a,b],[-a,-b],[a,-b],[a,b]][n];
  const theta=(Math.PI*.5)*(1+n+u); x=o[0]+r*Math.cos(theta);z=o[1]+r*Math.sin(theta);
 }else{
  const side=band/2,[sx,sz,ex,ez]=[[a,Z,-a,Z],[-X,b,-X,-b],[-a,-Z,a,-Z],[X,-b,X,b]][side];
  x=lerp(sx,ex,u);z=lerp(sz,ez,u);
 }
 return [x,z];
}
export function arenaDimensions(p){
 const look=arenaLooks[p.id], X=p.length/2,Z=p.width/2, sp=.84;
 const tiers=Math.max(0,p.tiers), bend=5+look.corner*10;
 let out=0, top=0;
 const levels=[];
 for(let i=0;i<tiers;i++){
  const rows=(Math.max(3,Math.floor(p.rows*(i===0?1:i===1?.83:.79)))), d=rows*sp;
  const rise=Math.tan((look.rake[i]+(p.rake-28)*.64)*Math.PI/180)*sp*p.height;
  const level={r0:out,h0:top,rows,d,rise};levels.push(level);
  out+=d+(i===tiers-1?0:2.5);
  top+=rise*rows+(i===tiers-1?0:2.7);
 }
 const reserve=p.id==='dortmund'?7:0;
 return {X,Z,bend,tiers,levels,out,top,
  outerX:X+p.gap+out+reserve+5,outerZ:Z+p.gap+out+5,topY:top+4.5};
}
function atlas(p,look){
 const c=document.createElement('canvas');c.width=512;c.height=256;
 const y=c.getContext('2d'),random=rnd(2410+p.id.charCodeAt(0)),occ=p.fill/100;
 y.fillStyle=look.wall;y.fillRect(0,0,512,256);
 for(let row=0;row<32;row++){
  const Y=row*8;
  y.fillStyle='#19252b';y.fillRect(0,Y+6,512,2);
  for(let col=0;col<104;col++){
   const X=col*5;
   if(random()<.014)continue;
   y.fillStyle=p.color||look.seat;y.fillRect(X,Y+1,4,5);
   if(random()<occ){
    y.fillStyle=look.cloth[Math.floor(random()*look.cloth.length)];y.fillRect(X,Y-.4,4,5);
    y.fillStyle=['#a67d68','#d4ae9a','#7f5749','#c89984'][Math.floor(random()*4)];y.fillRect(X+1,Y-1,2.1,2.2);
   }
  }
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
}
function makeStrips(){
 const pos=[],uv=[],tri=[];
 return {
  face(q,t=[[0,0],[1,0],[1,1],[0,1]]){
   const i=pos.length/3, a=new T.Vector3(...q[0]),b=new T.Vector3(...q[1]),d=new T.Vector3(...q[3]);
   if(new T.Vector3().crossVectors(b.sub(a),d.sub(a)).lengthSq()<1e-10)return;
   pos.push(...q.flat());uv.push(...t.flat());tri.push(i,i+1,i+2,i,i+2,i+3);
  },
  mesh(mat,name){
   if(!tri.length)return null;
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(tri);g.computeVertexNormals();
   const m=new T.Mesh(g,mat);m.name=name;return m;
  }
 };
}
function material(color,extra={}){return new T.MeshStandardMaterial({color,roughness:.8,side:T.DoubleSide,...extra});}
export function buildPhotoArena(p){
 const d=arenaDimensions(p),look=arenaLooks[p.id],night=kNight(p),root=new T.Group();
 root.name='Étude architecturale · '+p.id;
 if(!d.tiers)return root;
 const seating=beginArenaSeating(root,p,look);
 const {X,Z,bend,levels,out,top}=d,gap=Math.max(3.2,p.gap);
 const active=Array.from({length:8},(_,i)=>i).filter(i=>p.stands>=4||(i%2===0&&[0,4,2,6].slice(0,p.stands).includes(i)));
 const lightSteel=material(look.steel,{metalness:.31,roughness:.61});
 const stepsMat=material('#949b9d',{roughness:.96});
 const riserMat=material('#697479',{roughness:.98});
 const lipMat=material('#b5bcb9',{roughness:.93});
 const aisleMat=material('#a9a9a1',{roughness:.96});
 const sideMat=material('#27363e',{roughness:.92});
 const deckBright=material('#b5bdbe');
 const seatMat=material('#ffffff',{map:atlas(p,look),roughness:.95,emissive:night?0x10131c:0,emissiveIntensity:.23});
 const seatMutedMat=look.kind==='wall'?material('#9a9174',{map:seatMat.map,roughness:.96}):seatMat;
 const shellMat=material(look.roof,{roughness:look.kind==='silver'?.46:.74,metalness:look.kind==='silver'?.45:.06});
 const shadowMat=material(look.kind==='colonnade'?'#a0b0b3':look.kind==='wave'?'#9abac6':'#72848f',{roughness:.88,emissive:look.kind==='wave'?0x162027:0x101419,emissiveIntensity:night?.34:.24});
 const exteriorMat=material(look.kind==='wall'?'#596168':look.kind==='colonnade'?'#687c87':'#687783',{roughness:.82,emissive:0x161b22,emissiveIntensity:night?.40:.22});
 const bandMat=material(look.wall,{metalness:.25,roughness:.57});
 const glowMat=new T.MeshBasicMaterial({color:look.kind==='cushion'&&night?0xe93651:night?0xc2d7ee:0xe6e5dc,side:T.DoubleSide,toneMapped:!night});
 const roofLight=new T.MeshBasicMaterial({color:night?0xf4f5ff:0xf0f0ea,side:T.DoubleSide,toneMapped:false});
 const plat=makeStrips(),risers=makeStrips(),lips=makeStrips(),portals=makeStrips(),flag0=makeStrips(),flag1=makeStrips(),flag2=makeStrips(),aisles=makeStrips(),wall=makeStrips(),back=makeStrips(),glaze=makeStrips(),decks=makeStrips(),roof=makeStrips(),roofUnder=makeStrips(),seams=makeStrips(),shell=makeStrips(),lightBands=makeStrips();
 const by=(band,t,o,y)=>{
  const offset=p.form==='straight'?.58:p.form==='oval'?1.12:1;
  const [x,z]=arenaSection(X+gap+o,Z+gap+o,Math.min(Z+gap+o-2,(bend+o*.62)*offset),band,t);
  return [x,y,z];
 };
 const panel=(acc,band,u,v,oa,ob,ya,yb,ucs)=>{
  acc.face([by(band,u,oa,ya),by(band,v,oa,ya),by(band,v,ob,yb),by(band,u,ob,yb)],ucs);
 };
 const train=p.detail==='low'?5:p.detail==='high'?11:8;
 const chops=(band)=>band%2?Math.max(5,Math.round(train*look.corner)):train+2+(band===0||band===4?3:0);
 const extra=(band)=>look.kind==='wall'&&band===2?6.6:look.kind==='wall'&&(band===1||band===3)?2.4:look.kind==='wave'&&band%2===0?2.45:0;
 const vars=(band,t)=>{
  if(look.kind==='wave'){const samples=[4,-2,2,-1,6,-3,1,-1];return lerp(samples[band],samples[(band+1)%8],t)+Math.sin(Math.PI*t)*((band===0||band===4)?5.6:-.6);}
  if(look.kind==='silver')return 1.05*Math.sin((band+t)*Math.PI/4);
  return look.kind==='wall'&&band===2?2.8:0;
 };
 const pole=new T.CylinderGeometry(.5,.5,1,6), block=new T.BoxGeometry(), dummy=new T.Object3D(), metal=[], furniture=[], graphics=[];
 const colFill='#bcc9cf';
 const tube=(arr,a,b,diam,color)=>{
  const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u);
  dummy.position.copy(u.addScaledVector(dir,.5));dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());dummy.scale.set(diam,dir.length(),diam);dummy.updateMatrix();
  arr.push([dummy.matrix.clone(),new T.Color(color)]);
 };
 const box=(arr,point,size,angle,color)=>{dummy.position.set(...point);dummy.rotation.set(0,angle,0);dummy.scale.set(...size);dummy.updateMatrix();arr.push([dummy.matrix.clone(),new T.Color(color)]);};
 for(const band of active){
  const n=chops(band), lowGate=band===0;
  if(look.kind==='horseshoe'&&band===0){
   // A narrow vertical frontage closes the horseshoe, not a fourth full terrace.
   const wallX=X*.965, yMax=top*.77,z=Z+gap+1.25;
   box(furniture,[0,yMax*.48,z+.39],[2*wallX,yMax*.96,2.38],0,'#3f5b7f');
   for(let floor=1;floor<=5;floor++){
    const y=yMax*floor/5.5;
    box(furniture,[0,y,z-1.10],[2*wallX,.71,1.10],0,floor===3?'#d4ab37':'#7a8a99');
    for(let i=0;i<31;i++)box(furniture,[(i-15)*wallX/15,y+1.06,z-1.13],[wallX/18,1.29,.17],0,(i+floor)%5===0?'#88918c':'#304a63');
   }
   continue;
  }
  const yellowWall=look.kind==='wall'&&band===2;
  const southRows=levels.reduce((sum,t)=>sum+t.rows,0);
  const localLevels=yellowWall?[{r0:0,h0:0,rows:southRows,d:out+2.7,rise:(top+2.55)/southRows}]:levels;
  const facingMaterial=look.kind==='wall'&&!yellowWall?seatMutedMat:seatMat;
  for(let i=0;i<n;i++){
   const a=i/n,b=(i+1)/n,span=b-a, lane=band%2?.19:.16;
   let A=a+span*lane*.5,B=b-span*lane*.5;
   const open=look.kind==='wall'&&band%2===1&&i===Math.floor(n/2);
   if(open)continue; // open steel corners and breaks in the German-style bowl
   for(let j=0;j<localLevels.length;j++){
    const L=localLevels[j], over=j===localLevels.length-1?extra(band):0;
    const sectionLift=look.kind==='historic'&&j===levels.length-1?(band===4?4.6:band===3||band===5?1.8:0):0;
    const floor=L.h0+.5+sectionLift, rise=L.rise, r=L.r0, backwards=r+L.d+over;
    const cut=(i%4===1||i%5===3)&&L.rows>=9;
    const base=lowGate&&j===0&&i===Math.floor(n/2)?Math.min(3,L.rows-1):0;
    const rowDepth=(L.d+over)/L.rows;
    const passRow=Math.max(3,Math.floor(L.rows*.44)-1);
    const mouth0=lerp(A,B,.33),mouth1=lerp(A,B,.68);
    const chunk=5, nominal=p.detail==='low'?5:4;
    for(let startRow=0;startRow<L.rows;startRow+=chunk){
     const rows=[];
     const seatsFar=makeStrips();
     for(let rr=startRow;rr<Math.min(L.rows,startRow+chunk);rr++){
      const da=r+rr*rowDepth,db=da+rowDepth, hy=floor+rr*rise, next=hy+rise;
      const isMouth=cut&&rr>=passRow&&rr<passRow+3;
      const gaps=isMouth?[[A,mouth0],[mouth1,B]]:[[A,B]];
      const structural=isMouth?[[a,mouth0],[mouth1,b]]:[[a,b]];
      if(rr<base)continue;
      for(const [u,v] of structural){
       panel(plat,band,u,v,da,db,hy,hy);
       panel(risers,band,u,v,da,da,rr?hy-rise:Math.max(0,hy-.46),hy);
      }
      if(isMouth){
       // Recessed passage below the next intact row.
       const tunnelY=floor+(passRow-1)*rise, end=r+(passRow+3)*rowDepth-.10;
       panel(portals,band,mouth0,mouth1,da,db,tunnelY,tunnelY);
       if(rr===passRow){
        panel(portals,band,mouth0,mouth1,end,end,tunnelY,next+rise*2.35);
        const s0=by(band,mouth0,da,tunnelY),s1=by(band,mouth0,db+rowDepth*1.93,tunnelY);
        const t0=by(band,mouth1,da,tunnelY),t1=by(band,mouth1,db+rowDepth*1.93,tunnelY);
        portals.face([s0,s1,[s1[0],next+rise*2,s1[2]],[s0[0],next+rise*2,s0[2]]]);
        portals.face([t1,t0,[t0[0],next+rise*2,t0[2]],[t1[0],next+rise*2,t1[2]]]);
        const header=next+rise*2.13;
        panel(lips,band,mouth0,mouth1,da,da+.22,header,header);
        tube(metal,by(band,mouth0,da,header),by(band,mouth1,da,header),.083,'#a5adac');
       }
      }
      // Public circulation stairs separate from terrace rows: two treads per structural riser.
      for(const [u,v] of [[a,A],[B,b]]){
       const mid=da+rowDepth*.49, upper=hy+rise*.48;
       panel(aisles,band,u,v,da,mid,hy+.019,hy+.019);
       panel(aisles,band,u,v,mid,db,upper,upper);
       panel(risers,band,u,v,mid,mid,hy+.019,upper);
       if(rr%1===0){panel(lips,band,u,v,da,da+.058,hy+.032,hy+.032);panel(lips,band,u,v,mid,mid+.045,upper+.012,upper+.012);}
      }
      for(const [u,v] of gaps){
       const left=by(band,u,da,hy),right=by(band,v,da,hy);
       const nSeats=Math.max(1,Math.floor(Math.hypot(left[0]-right[0],left[2]-right[2])/.54));
       const shift=((band*11+i*17+j*23)%74)/104;
       const u1=shift+nSeats/104, v0=(rr%32)/32, v1=v0+1/32;
       const df=da+rowDepth*.44,dt=da+rowDepth*.78;
       panel(seatsFar,band,u,v,df,dt,hy+.16,hy+(p.fill>38?.81:.59),[[shift,v0],[u1,v0],[u1,v1],[shift,v1]]);
       // Shadow side on an exposed concrete riser, beneath the foremost seat edge.
       if(rr%nominal===0)panel(lips,band,u,v,da+.015,da+.044,hy+.009,hy+.009);
      }
      rows.push({rr,y:hy,da,db,ranges:gaps});
     }
     seating.add({rows,by,band,section:i,tier:j,far:seatsFar.mesh(facingMaterial,'Sièges lointains · rangées'),seatTint:look.kind==='wall'&&!yellowWall?new T.Color(p.color).multiplyScalar(.69).getHex():p.color});
    }
    // Continuous aisle railing only where a section is long enough to need a mid-aisle run.
    if(L.rows>=7&&(i%2===0||p.detail!=='low')){
     const edge=a+span*lane*.25,start=Math.min(L.rows-2,base+2);
     for(let rr=start;rr<L.rows-1;rr+=4){
      const end=Math.min(L.rows-1,rr+4),z0=r+(rr+.22)*rowDepth,z1=r+(end+.22)*rowDepth;
      const p0=by(band,edge,z0,floor+rr*rise),p1=by(band,edge,z1,floor+end*rise);
      tube(metal,p0,[p0[0],p0[1]+.90,p0[2]],.043,'#a9b5b7');
      tube(metal,[p0[0],p0[1]+.90,p0[2]],[p1[0],p1[1]+.90,p1[2]],.046,'#b3bec0');
     }
    }
    const hy=floor+L.rows*rise;
    panel(decks,band,a,b,backwards,backwards+1.5,hy,hy);
    panel(back,band,a,b,backwards+1.52,backwards+1.52,hy-(j?2.04:hy-.38),hy+.18);
    // Shadow band between upper and lower terraces.
    if(j>0){panel(back,band,a,b,r,r,Math.max(0,floor-2.67),floor+.09);panel(decks,band,a,b,r-1.6,r,floor-.13,floor-.13);}
    if(p.fill>=28&&band%2===0&&j===0&&i%2===0){
     const intense=look.kind==='wall'&&band===2||look.kind==='horseshoe'&&band===4;
     const count=p.detail==='low'?1:intense?4:2;
     for(let k=0;k<count;k++){
      const u=lerp(A,B,.22+k*.56/Math.max(1,count-1)),atRow=.19+((i*3+k*7)%7)*.078;
      const base=by(band,u,r+(L.d+over)*atRow,floor+L.rows*rise*atRow+.36);
      const H=intense?2.16:1.55, V=(i+k)%3===0?2.9:1.95;
      const tx=by(band,Math.min(.997,u+.001),r+(L.d+over)*atRow,base[1]),v=new T.Vector3(tx[0]-base[0],0,tx[2]-base[2]).normalize();
      const f=(t,y)=>{
       const q=Math.sin(t*Math.PI*1.52+k*.25)*t*.42;
       return [base[0]+v.x*V*t-v.z*q,base[1]+y+Math.sin(t*5+k*.3)*.10*t,base[2]+v.z*V*t+v.x*q];
      };
      tube(metal,base,[base[0],base[1]+H+.47,base[2]],.036,'#cbd2d6');
      for(let j=0;j<4;j++)for(let stripe=0;stripe<3;stripe++){
       const l=j/4,r0=(j+1)/4,lo=.39+stripe*(H-.27)/3,hi=.39+(stripe+1)*(H-.27)/3;
       [flag0,flag1,flag2][(stripe+i+k)%3].face([f(l,lo),f(r0,lo),f(r0,hi),f(l,hi)]);
      }
     }
    }
    if(i%2===0||p.detail!=='low'){
     tube(metal,by(band,a,backwards+.70,hy+.92),by(band,b,backwards+.70,hy+.92),.072,colFill);
     tube(metal,by(band,a,backwards+.70,hy),by(band,a,backwards+.70,hy+.92),.058,colFill);
    }
   }
   const outer=out+(look.kind==='wall'&&band===2?7:0);
   const upper=u=>top+5.25+vars(band,u);
   const inner=u=>upper(u)+((look.kind==='wave')?-.46:(look.kind==='wall'?.65:1.55));
   const riseBack=(look.kind==='colonnade'?.48:2.4);
   const rOuter=outer+(look.kind==='colonnade'?3.4:1.9);
   const rr=Math.min(outer-2,look.kind==='wave'?8+out*.28:look.kind==='colonnade'?out*.62:look.kind==='historic'?outer*.60:8+out*.36);
   const yA=upper(a),yB=upper(b);
   if((p.roof!=='open'&&look.kind!=='horseshoe')||(look.kind==='historic'&&band===4)||(look.kind==='horseshoe'&&band===6)) {
    const q1=by(band,a,rOuter,yA+riseBack),q2=by(band,b,rOuter,yB+riseBack),q3=by(band,b,rr,inner(b)),q4=by(band,a,rr,inner(a));
    const q=[q1,q2,q3,q4];roof.face(q);
    roofUnder.face(q.map(([x,y,z])=>[x,y-.35,z]));
    seams.face([q3,q4,[q4[0],q4[1]-.37,q4[2]],[q3[0],q3[1]-.37,q3[2]]]);
    if(look.kind==='ribs'){
     const x=by(band,a,rOuter+3.1,.15),y=by(band,a,rOuter+2.6,yA*.60),z=by(band,a,rOuter+1.1,yA+riseBack+.48),end=by(band,a,rr,inner(a)+.21);
     tube(metal,x,y,1.05,'#b7babc');tube(metal,y,z,1.13,'#c8d0d5');tube(metal,z,end,.80,'#b9c7cd');
    }
    if(look.kind==='wave'&&i%2===0){
     tube(metal,[q1[0],q1[1]+.08,q1[2]],[q4[0],q4[1]+.18,q4[2]],.19,'#c5d5db');
    }
    if(i%2===0||look.kind==='tower'){
     tube(metal,[q1[0],q1[1]-.63,q1[2]],[q4[0],q4[1]-.70,q4[2]],look.kind==='tower'?.38:look.kind==='wave'?.29:.16,look.kind==='wave'?'#b0c5d0':look.steel);
     if(look.kind==='wave'){
      const support=by(band,a,outer-.56,top-.24);
      const rib=by(band,a,rr+Math.max(1,(rOuter-rr)*.38),lerp(inner(a),yA+riseBack,.38)-.50);
      tube(metal,support,rib,.29,'#7c9aa8');
     }
     if(look.kind==='wave'||look.kind==='tower')
      tube(metal,by(band,a,rOuter,yA-2.7),[q4[0],q4[1]-.63,q4[2]],.16,look.steel);
    }
    const [ex,ez]=[q3[0]-q4[0],q3[2]-q4[2]];
    const W=Math.hypot(ex,ez);
    const point=[(q3[0]+q4[0])/2,(q3[1]+q4[1])/2-.50,(q3[2]+q4[2])/2];
    if(night||i%2===0)box(graphics,point,[W*.74,.15,.41],-Math.atan2(ez,ex),night?'#e1edff':'#cbcfcf');
   }
   const H=top+(look.kind==='colonnade'?1.85:2.3);
   if(look.kind==='colonnade'){
    panel(shell,band,a,b,rOuter,rOuter,H-2.5,H);
    panel(glaze,band,a,b,outer-1.2,outer-1.2,4.4,H-2.58);
    for(let k=0;k<4;k++){
     const l=lerp(a,b,(k+.1)/4),r0=lerp(a,b,(k+.91)/4),y=H*.48;
     panel(decks,band,l,r0,outer-1.13,outer-1.13,y,y+.092);
     tube(metal,by(band,l,outer-1.12,4.4),by(band,l,outer-1.12,H-2.58),.07,'#b0bbc0');
    }
   }else if(look.kind==='silver'||look.kind==='cushion'){
    const slats=look.kind==='silver'?(p.detail==='low'?11:18):4;
    for(let m=0;m<slats;m++){
     const y=2.2+(H-2.2)*m/slats, dy=(H-2.2)/slats;
     const bulge=look.kind==='cushion'?Math.sin(Math.PI*(m+.5)/slats)*2:Math.sin(Math.PI*m/slats)*1.25;
     const off=rOuter+bulge;
     panel(back,band,a,b,off-.26,off-.26,y,y+dy);
     if(look.kind==='cushion'){
      const hA=y+dy*.10,hB=y+dy*.87,cen=(a+b)*.5;
      for(let k=0;k<2;k++){
       const l=lerp(a,b,(k+.07)/2),r=lerp(a,b,(k+.93)/2),u=(l+r)/2;
       const bot=by(band,u,off,hA),topP=by(band,u,off,hB),left=by(band,l,off,(hA+hB)/2),right=by(band,r,off,(hA+hB)/2),centre=by(band,u,off+.48,(hA+hB)/2);
       (night?lightBands:shell).face([bot,right,centre,left]);
       shell.face([left,centre,topP,topP]);
       (night?lightBands:shell).face([centre,right,topP,topP]);
      }
     }else panel(m%3===0?seams:shell,band,a,b,off,off+.18,y+dy*.12,y+dy*.77);
    }
   }else{
    for(let m=0;m<levels.length;m++){
     const y=(m+.42)*H/levels.length;
     panel(back,band,a,b,outer,rOuter,y-.53,y-.53);
     panel(shell,band,a,b,rOuter,rOuter,y-.53,y+.70);
     panel(wall,band,a,b,rOuter-.35,rOuter-.35,y+.71,y+H/levels.length-.66);
    }
    if(look.kind==='wave') panel(shell,band,a,b,rOuter,rOuter,H-.4,H+2.0);
   }
   // LED perimeter and small stadium details remain inside the architectural envelope.
   if(band%2===0){
    const y=.58, s=by(band,a,gap*.02,y), e=by(band,b,gap*.02,y);
    box(furniture,[(s[0]+e[0])/2,y,(s[2]+e[2])/2],[Math.hypot(e[0]-s[0],e[2]-s[2])*.88,.87,.16],-Math.atan2(e[2]-s[2],e[0]-s[0]),PAINT[(i+band)%PAINT.length]);
    if(i%3===0)box(graphics,[(s[0]+e[0])*.49,y+.08,(s[2]+e[2])*.49],[1.5,.075,.037],-Math.atan2(e[2]-s[2],e[0]-s[0]),'#d5e7ee');
   }
  }
 }
 // A quieter exterior plaza and landmark geometry sit behind the stadium envelope.
 const road='#6a7276', paving='#a0a6a7';
 for(const side of [-1,1]){
  const z=side*(d.outerZ+11.5);
  box(furniture,[0,.02,z],[d.outerX*1.48,.10,5.6],0,paving);
  box(furniture,[0,-.015,z+side*7.7],[d.outerX*1.75,.12,6.6],0,road);
  for(let i=-5;i<=5;i++){
   const x=i*d.outerX*.127;
   box(furniture,[x,.075,z+side*7.7],[3.1,.028,.11],0,'#ccc6b3');
   tube(metal,[x,.04,z+side*2.7],[x,4.75,z+side*2.7],.13,'#73868d');
   box(graphics,[x,4.73,z+side*2.68],[.74,.092,.34],0,'#d7e4eb');
   if(i%3===1||i%3===-1){
    box(furniture,[x,1.15,z+side*1],[2.65,2.25,2.3],0,'#8e9ba1');
    box(furniture,[x,2.36,z+side*1],[2.85,.22,2.46],0,'#c0cbcc');
    box(furniture,[x,1.73,z+side*2.16],[1.45,.65,.1],0,'#374953');
   }
  }
 }
 if(look.kind==='redarches'){
  for(const z of [-d.outerZ*.82,-d.outerZ*.48,d.outerZ*.48,d.outerZ*.82]){
   const w=d.outerX*.96, n=p.detail==='low'?25:39, path=u=>[(u-.5)*2*w,top+3+13.8*Math.sin(Math.PI*u),z];
   for(let i=1;i<=n;i++)tube(metal,path((i-1)/n),path(i/n),.48,'#a7373f');
   for(let i=2;i<12;i++){
    const a=path(i/13);tube(metal,a,[a[0],top+4,z],.085,'#89494c');
   }
  }
 }
 if(look.kind==='horseshoe'||look.kind==='historic'||look.kind==='wave'){
  const random=rnd(5884);
  for(let i=0;i<30;i++){
   const x=(i-14.5)*7.3, z=-d.outerZ-27-random()*33, h=3+random()*(look.kind==='horseshoe'?11:18);
   const color=['#afa59b','#888f97','#d5beaa','#aa927d','#a9a69c'][i%5];
   box(furniture,[x,h*.5,z],[5.3+random()*3.2,h,7.8],0,color);
   box(furniture,[x,h+.07,z+.04],[5.7+random()*2.2,.18,8.05],0,'#727882');
  }
 }
 const mesh=(part,mat,name)=>{const a=part.mesh(mat,name);if(a)root.add(a);};
 for(const [part,mat,name] of [[plat,stepsMat,'Marches de tribune · dalles'],[risers,riserMat,'Contremarches verticales'],[lips,lipMat,'Nez de marche'],[portals,sideMat,'Passages de tribune en retrait'],[aisles,aisleMat,'Allées et escaliers'],[wall,stepsMat,'Socle béton'],[back,sideMat,'Concourse sombre'],[glaze,exteriorMat,'Clairières et vitrages périphériques'],[decks,deckBright,'Niveaux et coursives'],[roof,shellMat,'Toit · peau extérieure'],[roofUnder,shadowMat,'Toit · sous-face'],[seams,lightSteel,'Bords et membranes'],[shell,shellMat,'Façades'],[lightBands,glowMat,'Membrane nocturne'],[flag0,material(look.cloth[0]),'Drapeaux · teinte A'],[flag1,material(look.cloth[1]),'Drapeaux · teinte B'],[flag2,material(look.cloth[2]),'Drapeaux · teinte C']])mesh(part,mat,name);
 const emit=(g,m,arr,name)=>{
  if(!arr.length)return;
  const x=new T.InstancedMesh(g,m,arr.length);x.name=name;
  arr.forEach(([a,b],i)=>{x.setMatrixAt(i,a);x.setColorAt(i,b);});x.computeBoundingSphere();root.add(x);
 };
 emit(pole,material('#ffffff',{metalness:.27,roughness:.65}),metal,'Structure et garde-corps');
 emit(block,material('#ffffff',{emissive:night?0x132c40:0,emissiveIntensity:.75}),furniture,'Écrans LED sans marque');
 emit(block,roofLight,graphics,'Lignes de projecteurs');
 // A dark player passage, alignment shared with the existing gameplay contract.
 const tunnelGeo=new T.BoxGeometry(),tunnelTrim=material('#202a31');
 for(const [x,y,z,w,h,dep] of [[-1.63,1.15,Z+gap+.8,.22,2.3,4.9],[1.63,1.15,Z+gap+.8,.22,2.3,4.9],[0,2.38,Z+gap+.8,3.38,.26,4.9]]){
  const m=new T.Mesh(tunnelGeo,tunnelTrim);m.position.set(x,y,z);m.scale.set(w,h,dep);root.add(m);
 }
 seating.finish();
 if(p.stands===4)addArenaExterior(root,p,{...d,kind:look.kind,detail:p.detail});
 return root;
}
