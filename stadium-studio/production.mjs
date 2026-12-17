import * as T from 'three';
import {isArenaStudy,buildPhotoArena} from './arena-art.mjs';
import {disposeArenaSeatCache} from './arena-seating.mjs';
import {authoredGrounds, grassArt, matchNightPitch, localGroundArt} from './grounds-art.mjs';
export const profiles={low:{rows:3,people:5,curve:18,dpr:1},medium:{rows:2,people:3,curve:32,dpr:1.35},high:{rows:1,people:2,curve:56,dpr:1.65}};
export const spec=p=>({...p,stands:p.stands??(p.tiers?(p.roof==='side'?1:4):0),gap:p.gap??(p.tiers?6:1.5),rake:p.rake??(p.id==='dortmund'?34:28),height:p.height??1,setting:p.setting??(p.tiers?'urban':'district'),weather:p.weather??'clear',time:p.time??'day',detail:p.detail??'medium',fill:p.fill??0,material:p.material??'concrete',form:p.form??(p.roof==='oval'||p.roof==='shell'?'oval':p.roof==='wave'||p.roof==='ring'?'rounded':'straight')});
export function pitchContract(p,format=p.length<43?'3v3':p.length<60?'5v5':p.length<85?'7v7':'11v11'){
 const X=p.length/2,Z=p.width/2,gw=format==='11v11'?7.32:format==='7v7'?6:format==='5v5'?4:3,gh=format==='11v11'?2.44:2;
 return {units:'m',axis:{length:'x',height:'y',width:'z'},format,bounds:{min:[-X,0,-Z],max:[X,0,Z]},goals:[-1,1].map(s=>({position:[s*X,0,0],facing:[-s,0,0],width:gw,height:gh})),spawn:{kickoff:[0,0,0],teams:[-1,1].map(s=>[s*X*.35,0,0]),tunnel:[0,0,Z+(p.gap??1.5)]},collisions:{ground:{y:0},outOfPlay:'pitch bounds',enclosure:p.id==='city'?'original city cage; no physics mesh':'not generated'}};
}
export function dispose(root){disposeArenaSeatCache(root);const gs=new Set(),ms=new Set(),ts=new Set(); root.traverse(o=>{if(o.isInstancedMesh)o.dispose(); if(o.geometry)gs.add(o.geometry);if(o.material)for(const m of [].concat(o.material)){ms.add(m);if(m.map)ts.add(m.map);}});gs.forEach(o=>o.dispose());ms.forEach(o=>o.dispose());ts.forEach(o=>o.dispose());}
export function environment(raw,artAssets={}){
 const p=spec(raw), profile=profiles[p.detail]||profiles.medium, root=new T.Group(), X=p.length/2,Z=p.width/2, gap=p.gap;
 const art=authoredGrounds.has(p.id),arena=isArenaStudy(p.id)&&p.tiers>0;
 const cube=new T.BoxGeometry(), cyl=new T.CylinderGeometry(.5,.5,1,7), skin=new T.SphereGeometry(.5,8,5), batches=new Map(), dummy=new T.Object3D();
 const add=(g,mat,color,x,y,z,w,h,d,ry=0,rx=0,rz=0)=>{const key=g.uuid+mat;if(!batches.has(key))batches.set(key,{g,mat,items:[]});batches.get(key).items.push([color,x,y,z,w,h,d,ry,rx,rz]);};
 const b=(...a)=>add(cube,...a), c=(...a)=>add(cyl,...a), o=(...a)=>add(skin,...a);
 const segment=(a,d,r,color,mat='steel')=>{let v=new T.Vector3(...a),w=new T.Vector3(...d),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),w.clone().sub(v).normalize()),e=new T.Euler().setFromQuaternion(q);c(mat,color,...v.lerp(w,.5).toArray(),r,Math.hypot(...a.map((x,i)=>x-d[i])),r,e.y,e.x,e.z);};
 const stripe=()=>{const cv=document.createElement('canvas');cv.width=1024;cv.height=1024;const ctx=cv.getContext('2d');const colors={grass:['#426b38','#527a41'],synthetic:['#346c48','#38734c'],asphalt:['#56636b','#59666c'],gravel:['#927b61','#8b755e']};const [base,alt]=colors[p.surface]??colors.grass;if((art||arena)&&p.surface==='grass'){grassArt(ctx,1024);if(arena&&p.time==='night')matchNightPitch(ctx,1024);const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;return tx;}for(let i=0;i<12;i++){ctx.fillStyle=i%2?base:alt;ctx.fillRect(Math.floor(i*1024/12),0,87,1024);} let seed=7112;for(let i=0;i<145000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;ctx.fillStyle=(seed&1)?'#bfd08b20':'#131e141e';ctx.fillRect(seed%1024,(seed>>>16)%1024,1+(seed%3===0),1);} const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;return tex;};
 const land=arena?'#555c60':art?'#707450':p.setting==='rural'?'#56594c':'#656967', apron=p.surface==='asphalt'?'#696d70':'#687865';
 const border=gap+1.5, spread=art||arena?920:315;
 // Non-overlapping terrain rings: no large background triangle traverses the pitch.
 for(const side of [-1,1]){
  b('stone',apron,side*(X+border/2),-.105,0,border,.18,p.width+border*2);
  b('stone',apron,0,-.105,side*(Z+border/2),p.length,.18,border);
  b('stone',land,side*(X+border+spread/2),-.135,0,spread,.18,p.width+(border+spread)*2);
  b('stone',land,0,-.135,side*(Z+border+spread/2),p.length+border*2,.18,spread);
 }
 const lawn=new T.Mesh(new T.PlaneGeometry(p.length,p.width),new T.MeshStandardMaterial({map:stripe(),roughness:.99}));lawn.rotation.x=-Math.PI/2;lawn.position.y=.008;root.add(lawn);
 const white='#edeedc', line=(x,z,w,d)=>b('paint',white,x,.023,z,w,.017,d), contract=pitchContract(p);
 const rad=Math.min(p.width*.17,9.15), large=contract.format==='11v11';
 const ring=(x,z,r,a0=0,a1=2*Math.PI)=>{for(let i=0;i<profile.curve;i++){const a=a0+(i+.5)*(a1-a0)/profile.curve;b('paint',white,x+r*Math.cos(a),.024,z+r*Math.sin(a),.1,.017,r*(a1-a0)/profile.curve+.018,-a);}};
 ring(0,0,rad);line(0,0,.1,p.width);line(0,0,.2,.2);
 for(const s of [-1,1]){
  line(0,s*Z,p.length,.1);line(s*X,0,.1,p.width);
  const a=contract.goals[0],gb=a.width/2;for(const k of [-1,1]){c('paint',white,s*X,a.height/2,k*gb,.105,a.height,.105);segment([s*X,a.height,k*gb],[s*(X+1.6),.08,k*gb],.07,white);segment([s*X,.055,k*gb],[s*(X+1.6),.055,k*gb],.06,white);}
  segment([s*X,a.height,-gb],[s*X,a.height,gb],.11,white);
  for(let n=0;n<=12;n++){const z=-gb+n*a.width/12;segment([s*X,a.height,z],[s*(X+1.6),.08,z],.017,white,'net');}
  for(let n=0;n<6;n++){const f=n/6;segment([s*(X+1.6*f),a.height*(1-f),-gb],[s*(X+1.6*f),a.height*(1-f),gb],.016,white,'net');}
  if(large){for(const [len,w] of [[16.5,40.32],[5.5,18.32]]){line(s*(X-len),0,.1,w);for(const k of [-1,1])line(s*(X-len/2),k*w/2,len,.1);}line(s*(X-11),0,.22,.22);const a=Math.acos(5.5/9.15);ring(s*(X-11),0,9.15,s>0?Math.PI-a:-a,s>0?Math.PI+a:a);}
 }
 if(arena){
  const a=p.id==='dortmund'?'#dcca42':p.id==='marseille'?'#83b9dc':'#c4b14e';
  for(const s of [-1,1])for(const k of [-1,1]){
   c('steel','#dce4e1',s*X,.73,k*Z,.034,1.43,.034);
   b('paint',a,s*(X+.18),1.25,k*Z,.37,.31,.033,s*k*.25);
  }
  for(const s of [-1,1]){
   b('stone','#6b7a82',s*10,.068,Z+2.42,7.3,.12,2.1);
   b('steel','#25323a',s*10,.53,Z+2.89,6.6,.64,.21);
   for(let j=0;j<7;j++)b('paint',p.color,s*10+(j-3)*.84,.85,Z+2.61,.62,.22,.59);
   b('steel','#879da6',s*10,1.99,Z+2.95,6.8,.12,1.41);
   for(const k of [-1,1])b('steel','#485b64',s*10+k*3.35,1.02,Z+3.45,.09,1.99,.11);
  }
 }
 const court=p.tiers===0;
 if(court){
  for(const s of [-1,1])for(const axis of [0,1]){
   const len=2*(axis?Z+.9:X+.9),v=s*(axis?X+.9:Z+.9),f=(u,y)=>axis?[v,y,u]:[u,y,v];
   for(let i=0;i<=Math.ceil(len/2.5);i++){const u=-len/2+len*i/Math.ceil(len/2.5);b('steel','#384746',...f(u,1.55),.074,3.1,.074);}
   for(let i=1;i<=11;i++)b('net','#65746a',...f(0,i*.25),axis?.024:len,.014,axis?len:.024);
   for(let i=0;i<=Math.ceil(len/.31);i++){const u=-len/2+len*i/Math.ceil(len/.31);b('net','#65746a',...f(u,1.45),.013,2.7,.013);}
  }
 }
 const cover='#bbcad0', main=p.material==='brick'?'#936957':p.material==='metal'?'#889aa1':'#a7a5a0', trim='#46535a';
 const rise=Math.tan(p.rake*Math.PI/180)*.84*p.height;
 const walk=(e)=>{const s=e.sign,v=(e.axis?X:Z)+gap, span=(e.axis?p.width:p.length)+(p.form==='straight'?gap:gap*2);
  const frame=(u,dist)=>{let bulge=p.form==='oval'?4.8:p.form==='rounded'?2:0;let k=bulge*(1-(2*u/span)**2);let angle=(e.axis?Math.PI/2:0)+s*8*bulge*u/(span*span)*(e.axis?-1:1);return {x:e.axis?s*(dist+k):u,z:e.axis?u:s*(dist+k),angle};};
  const put=(mat,col,u,y,dist,w,h,d)=>{let P=frame(u,dist);b(mat,col,P.x,y,P.z,w,h,d,P.angle);};
  const n=Math.max(5,Math.round(span/7)), seg=span/n, aisle=seg*.15, arear=p.rows*.84;
  for(let t=0;t<p.tiers;t++){
   const rows=(p.roof==='asymmetric'&&!e.axis&&s===1)?Math.max(3,Math.floor(p.rows*.31)):p.roof==='steep'&&e.axis&&s===-1?p.rows+8:p.rows;
   const setback=t*(arear+1.8), base=t*(p.rows*rise+2.25), end=rows*.84;
   for(let j=0;j<rows;j++){
    const y=.44+base+j*rise, dist=v+setback+j*.84;
    for(let k=0;k<n;k++){
     const u=(k+.5)*seg-span/2, tunnel=!e.axis&&s===1&&t===0&&k===Math.floor(n/2)&&j<5;
     if(!tunnel){put('stone',main,u,y-rise*.5,dist,seg+.04,rise+.05,.87);if(j%profile.rows===0){const count=Math.max(2,Math.floor((seg-aisle)/(.56*profile.rows)));for(let m=0;m<count;m++){
      const ux=u+(m+.5-count/2)*(seg-aisle)/count;
      put('seat',p.color,ux,y+.10,dist-.07,.42,.13,.42);put('seat',p.color,ux,y+.27,dist+.13,.42,.28,.08);
      if(((m*13+k*11+j*37+t*17)%100)<p.fill&&m%profile.people===0){const P=frame(ux,dist);b('cloth',['#d8cbb2','#404d61','#dca352','#934f4a'][(m+j+k)%4],P.x,y+.48,P.z,.31,.51,.28,P.angle);o('cloth','#b69876',P.x,y+.82,P.z,.22,.25,.21);}
     }}
      if(k>0)put('paint','#c5c1af',u-seg/2,y+.012,dist,aisle*.76,.026,.81);
     }
    }
   }
   for(let k=0;k<n;k++){const u=(k+.5)*seg-span/2, dist=v+setback+end;
    const h=base+rows*rise+1.1;put('stone',trim,u,h/2,dist+.15,seg+.04,h,.45);
    if(k%2===0)put('stone',main,u,h/2,dist+.48,.33,h,.62);
    put('steel',trim,u,h+.13,dist,seg+.02,.07,.07);
    if(t===p.tiers-1&&!['open','none'].includes(p.roof)){
     const wave=p.roof==='wave'?2.9*Math.cos(u/span*Math.PI*2):0;
     const h2=h+3+wave, reach=Math.min(end+2.5,p.tiers===1?10:17);
     put('roof',cover,u,h2,dist-reach*.45,seg+.06,.23,reach);put('steel',trim,u,h2-.29,dist-reach*.45,.17,.22,reach);
     put('steel',p.roof==='steep'?'#d9b945':'#808e94',u,h2/2,dist+.42,.24,h2,.28);
     put('roof','#e2e8e9',u,h2+.17,dist+1,seg+.08,.63,.24);
    }
   }
  }
 };
 const sides=[{axis:0,sign:1},{axis:0,sign:-1},{axis:1,sign:-1},{axis:1,sign:1}];
 if(!arena)for(const e of sides.slice(0,p.stands))walk(e);
 if(p.tiers&&!arena){
  const outer=gap+p.tiers*(p.rows*.84+1.8);
  const perimeter=['oval','shell','wave'].includes(p.roof)||p.form==='oval';
  if(perimeter){
   const ax=X+outer+5, az=Z+outer+5, height=p.tiers*p.rows*rise+Math.max(4,p.tiers*1.6);
   const count=profile.curve*2, ring=(u,k)=>{
    const C=Math.cos(u),S=Math.sin(u),ex=.60;
    return [k*ax*Math.sign(C)*Math.abs(C)**ex,k*az*Math.sign(S)*Math.abs(S)**ex];
   };
   for(let i=0;i<count;i++){
    const a=2*Math.PI*i/count, a2=2*Math.PI*(i+1)/count, mid=(a+a2)*.5;
    const [xa,za]=ring(a,1),[xb,zb]=ring(a2,1),[x,z]=[(xa+xb)/2,(za+zb)/2];
    const theta=-Math.atan2(zb-za,xb-xa),w=Math.hypot(xb-xa,zb-za),wave=p.roof==='wave'?2.4*Math.cos(2*mid):0;
    for(let j=0;j<4;j++){
     const y=2.2+(height-2.2)*(j+.5)/4, inset=j===0?.978:j===3?.992:1;
     const palette=p.roof==='shell'?['#818e95','#adb8be','#b8c5cc','#9eabb2']:p.roof==='oval'?['#b7c8ce','#d3dde0','#d3dde0','#beccd1']:['#7c909c','#95a8af','#b6c6ca','#dee9ed'];
     const tint=p.time==='night'&&p.roof==='oval'&&j>0?'#ab5562':palette[j];
     b(p.time==='night'&&p.roof==='oval'&&j>0?'glow':'roof',tint,x*inset,y+wave*j/3,z*inset,w+.03,(height-2.2)/4-.14,j===0?.23:j===3?.35:.69,theta);
     if(p.roof==='oval'&&j>0)o('roof',tint,x*inset,y,z*inset,w*.96,(height-2.2)/4-.18,1.31,theta);
    }
    if(i%2===0)b('steel',trim,x,1.16,z,.4,2.4,.4,theta);
   }
  }
  if(p.roof==='towers'||p.roof==='columns'){for(const s of [-1,1])for(const k of [-1,1]){const n=p.roof==='columns'?11:2;for(let i=0;i<n;i++){const h=12+p.tiers*p.rows*rise;c('stone','#d5d9d9',s*(X+outer-i*4),h/2,k*(Z+outer+1),n===2?3.5:.38,h,n===2?3.5:.38);}}}
  if(p.roof==='arch'){const x=X+outer*.65,z=-Z-outer*.7;for(let i=0;i<48;i++){const at=i*Math.PI/48,at2=(i+1)*Math.PI/48,F=a=>[x*Math.cos(a),19+36*Math.sin(a),z];segment(F(at),F(at2),1.35,'#e1e9ed');}}
  for(const s of [-1,1])for(let i=-6;i<=6;i++){if(s===1&&i===0)continue;b('paint',i%3===0?'#2d5162':'#344047',i*6,.51,s*(Z+Math.min(gap-1,3)),5.7,.75,.19);b('paint','#bdc6c2',i*6,.57,s*(Z+Math.min(gap-1,3)-.12),1.9,.09,.024);}
  for(const s of [-1,1]){b('steel',trim,s*9,1,Z+2.2,6,2,.15);b('roof',cover,s*9,2,Z+1.7,6,.1,1.65);b('seat',p.color,s*9,.52,Z+1.65,5.7,.16,.43);}
  const tx= -p.length/2 +(Math.floor(Math.max(5,Math.round((p.length+gap)/7))/2)+.5)*(p.length+gap)/Math.max(5,Math.round((p.length+gap)/7))-gap/2;
  const depth=4.2;
  for(const s of [-1,1])b('stone',trim,tx+s*1.35,1,Z+gap+1.65,.13,2,depth);
  b('stone',trim,tx,2.15,Z+gap+1.65,2.8,.15,depth);
  b('stone','#837e6f',tx,.012,Z+gap+1.65,2.65,.035,depth);
  if(p.setting==='campus'){
   const cx=-X*.11,cz=-Z-gap-18,w=42,d=20;
   b('seat','#56794e',cx,.025,cz,w,.025,d);
   for(const k of [-1,1]){line(cx,cz+k*d*.5,w,.10);line(cx+k*w*.5,cz,.10,d);}line(cx,cz,.10,d);ring(cx,cz,3);
   b('stone','#c4bcb0',X*.72,2.2,cz,16,4.4,11);b('roof','#424d50',X*.72,4.49,cz,16.9,.18,12);b('glass','#789196',X*.72,2.2,cz+5.52,10,1.8,.08);
  }
  if(p.id==='amateur')for(const s of [-1,1])for(let i=0;i<17;i++){
   const x=-X+2*X*i/16,z=s*(Z+3.2);
   if(i===8&&s===1)continue;
   c('steel','#665c4d',x,.48,z,.09,.96,.09);
   if(i<16&&!(s===1&&i===7))segment([x,.72,z],[x+2*X/16,.72,z],.085,'#79705b');
  }
 }
 const towers=arena?0:p.tiers?4:2;
 for(let i=0;i<towers;i++){
  const h=p.tiers?Math.max(12,p.tiers*p.rows*rise+7):7,s=i%2?-1:1,k=i<2?-1:1,x=s*(X+gap+1),z=k*(Z+gap+2);
  c('steel','#778489',x,h/2,z,.33,h,.33);b('steel',trim,x,h,z,2.45,.54,.42);for(let n=0;n<5;n++)b('lamp',p.time==='night'?'#fff5cf':'#b7c1c1',x+(n-2)*.40,h,z-k*.25,.24,.31,.13);
 }
 if(!art&&!arena&&p.setting!=='none'){const urban=!['rural','campus'].includes(p.setting);for(let i=0;i<10;i++){
  const x=-X+i*p.length/9,z=-Z-(gap+24+p.tiers*p.rows*.84+12+i%3*3),h=urban?5+(i*7%11):3+(i%3);
  const side=i%2?-1:1, px=-X+i*p.length/9,pz=side*(Z+gap+8+p.tiers*p.rows*.84);
  b('stone','#81817a',px,.01,pz,9,.035,3);c('stone','#68513d',px,1.25,pz,.23,2.5,.23);
  o('cloth',i%2?'#576d47':'#64794f',px,3,pz,3.8,3.2,3.5);
  if(urban){b('stone',['#aea49c','#8e9ba0','#b9ac96'][i%3],x,h/2,z,7,h,7);for(let y=1.5;y<h-.5;y+=2)for(let k=-2;k<=2;k+=2)b('glass','#5c6e78',x+k,y,z+3.53,.92,.9,.09);}
  else{c('stone','#68513d',x,h*.5,z,.24,h,.24);o('cloth','#55694a',x,h,z,2.7,3.2,2.5);}
 }}
 for(const {g,mat,items} of batches.values()){
  const m=new T.MeshStandardMaterial({roughness:mat==='glass'?.3:mat==='roof'?.57:.88,metalness:mat==='steel'?.31:0,emissive:mat==='lamp'&&p.time==='night'?0xffdca2:mat==='glow'?0x711329:0,emissiveIntensity:mat==='glow'?.82:2});
  const mesh=new T.InstancedMesh(g,m,items.length);mesh.name=mat;items.forEach(([col,x,y,z,w,h,d,ry,rx,rz],i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color(col));});mesh.computeBoundingSphere();root.add(mesh);
 }
 if(art){const stage=localGroundArt(p,artAssets);root.add(stage);}
 if(arena)root.add(buildPhotoArena(p));
 return root;
}
