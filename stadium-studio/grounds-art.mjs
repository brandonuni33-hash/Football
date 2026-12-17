import * as T from 'three';
export const authoredGrounds=new Set(['amateur','academy','regional']);
let sharedTreeImage;
export async function acquireGroundAssets(){
 if(!sharedTreeImage)sharedTreeImage=new T.ImageLoader().loadAsync(import.meta.env.BASE_URL+'original-city/platane.webp').catch(()=>null);
 return {tree:await sharedTreeImage};
}
const palette={
 amateur:{name:'Les Tilleuls',wall:0xe9d2ac,roof:0x695a55,metal:0x49676b,asphalt:0x76756e,green:0x6a764f},
 academy:{name:'Campus des Rives',wall:0xd9d3bb,roof:0x465b68,metal:0x335d61,asphalt:0x727d7b,green:0x627b55},
 regional:{name:'Stade des Rives',wall:0xd2a68a,roof:0x664a43,metal:0x67494c,asphalt:0x76746d,green:0x6c7550}
};
export function grassArt(ctx,N,seed=13){
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 ctx.fillStyle='#54713e';ctx.fillRect(0,0,N,N);
 for(let i=0;i<12;i++){
  ctx.fillStyle=i%2?'#526f3c':'#5e7a46';
  ctx.fillRect(Math.floor(i*N/12),0,Math.ceil(N/12)+1,N);
 }
 for(let i=0;i<180;i++){
  const x=rand()*N,y=rand()*N,r=N*(.008+rand()*.044);
  const a=ctx.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,i%3===0?'#aaa36934':'#3247282c');a.addColorStop(1,'#51684800');
  ctx.fillStyle=a;ctx.fillRect(x-r,y-r,2*r,2*r);
 }
 for(let i=0;i<110000;i++){
  const x=rand()*N,y=rand()*N;ctx.fillStyle=i%2?'#c3b27724':'#21351e25';ctx.fillRect(x,y,1+(i%7===0),1+(i%13===0));
 }
 for(const x of [N*.03,N*.97]){
  const y=N*.5,r=N*.145;
  ctx.save();ctx.translate(x,y);ctx.scale(.56,1);
  const g=ctx.createRadialGradient(0,0,r*.16,0,0,r);g.addColorStop(0,'#b59b655b');g.addColorStop(1,'#83764e00');ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
 }
}
// Small baked perimeter falloff for match-night presets. No extra light count.
export function matchNightPitch(ctx,N){
 const v=ctx.createRadialGradient(N*.49,N*.5,N*.12,N*.49,N*.5,N*.70);
 v.addColorStop(0,'#1b243100');v.addColorStop(.59,'#111a2440');v.addColorStop(1,'#10151f9a');
 ctx.fillStyle=v;ctx.fillRect(0,0,N,N);
 for(const [x,y,a] of [[.28,.26,.18],[.73,.74,.15],[.65,.27,.11]]){
  const spot=ctx.createRadialGradient(x*N,y*N,0,x*N,y*N,N*.34);
  spot.addColorStop(0,`rgba(182,207,181,${a})`);spot.addColorStop(1,'#b5d4cb00');
  ctx.fillStyle=spot;ctx.fillRect(0,0,N,N);
 }
}
export function localGroundArt(p,assets={}){
 const C=palette[p.id], root=new T.Group();
 root.name='Scénographie · '+C.name;
 const X=p.length/2,Z=p.width/2, g=p.gap, B=Z+g;
 const box=new T.BoxGeometry(), treePlane=new T.PlaneGeometry(1,1), cyl=new T.CylinderGeometry(.5,.5,1,7), leaf=new T.IcosahedronGeometry(.5,0), roof=new T.BufferGeometry();
 roof.setAttribute('position',new T.Float32BufferAttribute([
  -.5,0,-.5, .5,0,-.5, .5,0,.5, -.5,0,.5, -.5,1,0, .5,1,0
 ],3));
 roof.setIndex([0,5,1,0,4,5,3,2,5,3,5,4,0,3,4,1,5,2]);roof.computeVertexNormals();
 const batch=new Map(), dummy=new T.Object3D();
 const add=(geo,kind,col,x,y,z,w,h,d,ry=0,rz=0)=>{
  const key=geo.uuid+kind;let entry=batch.get(key);if(!entry){entry={geo,kind,items:[]};batch.set(key,entry);}
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,ry,rz);dummy.updateMatrix();
  entry.items.push([dummy.matrix.clone(),new T.Color(col)]);
 };
 const b=(...a)=>add(box,...a), t=(...a)=>add(cyl,...a), f=(...a)=>add(leaf,...a);
 let seed=p.id==='amateur'?512:p.id==='academy'?719:989;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const wet=p.weather==='rain', dusk=p.time==='dusk', night=p.time==='night';
 const cast=!wet&&p.weather!=='mist'&&!night;
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;
 const sc=shadowCanvas.getContext('2d');
 const grad=sc.createRadialGradient(32,32,1,32,32,31);
 grad.addColorStop(0,'#111a24a4');grad.addColorStop(.52,'#17212960');grad.addColorStop(1,'#19252b00');
 sc.fillStyle=grad;sc.fillRect(0,0,64,64);
 const shadowTex=new T.CanvasTexture(shadowCanvas), contact=[];shadowTex.colorSpace=T.SRGBColorSpace;
 const shade=(x,z,w,d,rotation=0)=>contact.push([x,z,w,d,rotation]);
 const vertical=(x,z,h)=>{ t('steel',0x405250,x,h/2,z,.085,h,.085);shade(x+.12,z+.19,.7,.5); };
 const pavement=(x,z,w,d,color=C.asphalt,y=.006)=>b('masonry',color,x,y,z,w,.049,d);
 const fac=(x,z,w,d,h,levels,which,frontSide)=>{
  const type=[C.wall,0xd4ac87,0xdec4a6,0xc0ad9c,0xaead94][which%5], inward=frontSide??-Math.sign(z||-1);
  b('masonry',type,x,h/2,z,w,h,d);
  b('masonry',0x8c8580,x,.25,z,w+.08,.45,d+.08);
  add(roof,'roof',which%3===0?0x735649:C.roof,x,h+.035,z,w+.55,w>12?1.9:1.55,d+.6);
  b('stone',0xd6c2a4,x,h-.14,z,w+.18,.16,d+.15);
  for(const s of [-1,1]){
   b('trim',0x776b5e,x,h-.03,z+s*(d*.5+.17),w+.64,.12,.17);
   b('trim',0x766c62,x+w*.44,h*.48,z+s*(d*.5+.18),.073,h*.96,.078);
   for(let k=0;k<levels;k++){
    const y=h*(k+.53)/levels,u=x+s*(w*.5+.032),f=.83;
    b('trim',0xb6a28d,u,y,z+.5,.1,1.31,1.08);
    b('glass',0x435861,u+s*.082,y,z+.5,.076,f,f);
    b('trim',0xd8c6a9,u+s*.128,y,z+.5,.026,.87,.054);
   }
  }
  b('masonry',0x9d7863,x+w*.29,h+1.23,z-.35,.55,2.1,.64);
  b('roof',0x64605a,x+w*.29,h+2.32,z-.35,.72,.15,.78);
  const front=z+inward*(d/2+.03);
  const n=Math.max(2,Math.floor(w/2.5));
  for(let level=0;level<levels;level++){
   const Y=(level+.49)*h/levels;
   for(let j=0;j<n;j++){
    const u=x+(j+.5-n/2)*w/n;
    if(level===0&&j===0){
     b('trim',0x776a58,u,1.08,front,.86,2.15,.18);
     b('glass',night?0xc89155:0x30414d,u,1.53,front+inward*.11,.48,.69,.07);
     continue;
    }
    const warm=(night&&((j+which+level)%3===0));
    b('trim',0xbca486,u,Y,front,1.16,1.37,.11);
    b(warm?'window':'glass',warm?0xffba70:0x3c5962,u,Y,front+inward*.067,.82,1.04,.082);
    b('trim',0xe8dac0,u,Y,front+inward*.116,.065,1.04,.02);
    b('trim',0xe8dac0,u,Y+.07,front+inward*.118,.84,.048,.024);
    if(which%3!==1){
     b('trim',which%3===2?0x617a77:0x9c7059,u-.53,Y,front+inward*.115,.22,1.05,.065);
     b('trim',which%3===2?0x617a77:0x9c7059,u+.53,Y,front+inward*.115,.22,1.05,.065);
    }
    b('stone',0xd9c7aa,u,Y-.62,front+inward*.16,1.2,.11,.25);
   }
  }
  pavement(x,front+inward*.8,w+1,1.5,0xa49d89);
  shade(x+(cast?1.9:0),z+(cast?2.1:0),w*1.35,d*1.55);
 };
 const tree=(x,z,h,i,large=false)=>{
  if(assets.tree){
   for(let j=0;j<(p.detail==='high'?3:2);j++)add(treePlane,'trees',[0xd3c18f,0xaeba93,0xe4c49a][j],x,h*.50,z,h*.83,h,1,.28+i*.19+j*Math.PI*.5);
   pavement(x,z,1.52,1.47,0x535147,.023);
   shade(x,z,1.88,1.68);
   if(cast)shade(x+h*.24,z+h*.20,h*1.35,h*.63,.53);
   return;
  }
  const y=h/2.36;
  t('wood',0x514b38,x,y*.49,z,.13*h,y,.115*h);
  for(let j=0;j<3;j++){
   const a=j*Math.PI*2/3+i*.72;
   t('wood',0x64553e,x+Math.cos(a)*h*.082,y*.82,z+Math.sin(a)*h*.082,h*.045,y*.85,h*.043,a,.43);
  }
  const pos=[[0,0,0],[.19,-.10,.06],[-.18,-.07,.10],[.10,.11,-.14],[-.11,.12,-.14],[-.03,.22,.07]];
  for(let k=0;k<(p.detail==='low'?4:6);k++){
   const [u,v,w]=pos[k], radius=h*(large?.78:.69);
   const colors=[0x4c603b,0x667847,0x5a6c3e,0x81904e,0x6c7940,0x8f9452];
   f('canopy',colors[(i+k)%colors.length],x+u*h,h*.63+v*h,z+w*h,radius,radius*.76,radius*.9,i*.82+k*.45);
  }
  shade(x+(cast?h*.68:0),z+(cast?h*.53:0),h*1.92,h*.95,.55);
 };
 const hedge=(x,z,length,axis=0)=>{
  for(let i=0;i<Math.floor(length/1.6);i++){
   const u=(i-Math.floor(length/1.6)/2)*1.62, h=.74+rand()*.44;
   f('canopy',i%3===0?0x65774a:0x50663c,x+(axis?0:u),h*.43,z+(axis?u:0),1.85,h*1.4,1.66,rand());
  }
 };
 const bench=(x,z,color,flip=false)=>{
  const k=flip?-1:1;
  for(let j=0;j<4;j++) b('wood',color,x,.47,z+j*.079*k,2.1,.054,.072);
  for(let j=0;j<2;j++) b('wood',color,x,.75+j*.15,z+.34*k,2.1,.115,.065);
  for(const s of [-1,1]){
   b('steel',0x46545a,x+s*.84,.24,z+.15*k,.075,.49,.42);
   b('steel',0x46545a,x+s*.84,.71,z+.34*k,.062,.61,.082);
  }
  shade(x+.4,z+.18,2.7,.85);
 };
 const fence=(z,beg,end,height)=>{
  for(let i=Math.ceil(beg/2.5);i<=Math.floor(end/2.5);i++){
   const x=i*2.5;vertical(x,z,height);
   b('stone',0xa7a29a,x,.065,z,.21,.13,.22);
  }
  b('steel',0x526962,(end+beg)/2,height*.87,z,end-beg,.045,.055);
  b('steel',0x526962,(end+beg)/2,height*.40,z,end-beg,.042,.043);
 };
 // Street lanes, landscaped edges and deliberate gaps around the two entrances.
 const far=-B-6, near=B+(p.stands>0?Math.max(6,p.rows*.84+3):3);
 pavement(0,far-5.3,p.length+33,4.7,0x5e6161);
 pavement(0,far-2.55,p.length+30,1.15,0xaba395);
 pavement(0,near+3.4,p.length+23,2.7,0x8c8a7e);
 for(const side of [-1,1]){
  pavement(side*(X+8),0,2.1,p.width+27,0x969184);
  for(let j=-Math.floor(Z/3);j<=Math.floor(Z/3);j++){
   b('stone',0xbdb7a5,side*(X+8.9),.056,j*3, .1,.12,2.92);
  }
 }
 for(let i=-Math.floor(X/3.2);i<=Math.floor(X/3.2);i++){
  b('trim',0xbdb5a3,i*3.2,.042,far-5.3,1.2,.024,.10);
  b('stone',i%2===0?0xb3a99b:0xc2b7a5,i*3.2,.06,near+2.11,3.10,.13,.18);
 }
 const autos=[0x697f89,0xa49b91,0x76504b,0x798474,0x8e8a7b];
 for(let i=0;i<7;i++){
  const x=(i-3)*6.8+2.7,z=far-6.38,H=.61+rand()*.10,c=autos[i%autos.length];
  if(i===2||i===5)continue;
  b('trim',0x343b3c,x,.23,z,3.8,.29,1.54);
  f('paintwork',c,x,.52,z,4.14,.91,1.81,0);
  f('glass',0x5d7279,x-.16,.84,z,2.52,H,1.65,0);
  b('paintwork',c,x-.16,1.12,z,1.43,.07,1.21);
  for(const a of [-1,1])for(const j of [-1,1]){
   t('trim',0x313530,x+a*1.14,.25,z+j*.70,.56,.25,.56,0,Math.PI/2);
   b('trim',0xaaa799,x+a*1.14,.24,z+j*.855,.29,.26,.055);
  }
  for(const j of [-1,1]){b('trim',0xefe9cb,x+1.86,.49,z+j*.53,.085,.15,.37);b('trim',0x8a443e,x-1.86,.49,z+j*.51,.085,.15,.34);}
  shade(x+.28,z+.18,4.55,2.16);
 }
 fence(-Z-3.1,-X-3,X+3,1.24);
 fence(Z+2.4,-X+5,-6,1.02);
 fence(Z+2.4,6,X-5,1.02);
 for(const x of [-X*.70,-X*.40,X*.32,X*.65]) bench(x,far+2.55,0x975e44,true);
 // Keep context close enough to read at 1.7 m from the touchline.
 if(p.id==='academy'){
  fac(X*.75,far-11.5,17,7.3,5.2,2,4);
  fac(-X*.73,far-12.5,12,6.6,4.35,1,1);
 }else{
  fac(-X*.77,far-12.5,11,7.4,8.35,2,1);
  fac(-X*.5,far-12,11.8,7.1,6.7,2,2);
  fac(X*.71,far-12.2,15.3,7.4,p.id==='regional'?8.1:5.15,p.id==='regional'?2:1,3);
  fac(X*.92,far-10,8.5,5.5,4.1,1,4);
 }
 pavement(X*.71,near+4.8,18,8.2,0x8c8478);
 pavement(X*.59,near+13.8,38,7.3,0x67696a);
 pavement(X*.59,near+9.75,38,1.56,0xa69b8a);
 for(let i=0;i<17;i++)b('stone',i%2===0?0xb3a99b:0xc2b7a5,X*.59+(i-8)*2.22,.056,near+10.55,2.12,.13,.20);
 for(let i=0;i<5;i++){
  const x=X*.74+(i-2)*1.02;
  b('trim',0xc7c5ad,x,.036,near+11.85,.56,.012,1.1);
 }
 for(const s of [-1,1]){
  const x=X*.74+s*5.4,z=near+10.65;
  vertical(x,z,3.8);
  b('steel',0x535f60,x,3.77,z+.3,.18,.12,.72);
  b(night?'window':'trim',night?0xffba70:0xc1b48c,x,3.67,z+.57,.16,.12,.28);
 }
 bench(X*.74-6.1,near+10.23,0xa36c50,true);
 fac(X*.74,near+6.6,13,6.3,4.18,1,p.id==='regional'?2:0,1);
 fac(-X*.86,near+12.6,12.4,7.3,6.2,2,1);
 // Venue identity, small threshold walls, and an entry canopy.
 const sx=X*.74,sz=near+10.1;
 const sign=document.createElement('canvas');sign.width=512;sign.height=84;
 const text=sign.getContext('2d');text.fillStyle='#3b5557';text.fillRect(0,0,512,84);
 text.fillStyle='#ccbf9a';text.fillRect(12,9,488,2);text.fillRect(12,72,488,2);text.fillStyle='#fff4db';text.textAlign='center';text.textBaseline='middle';text.font='bold 34px sans-serif';text.fillText(C.name.toUpperCase(),256,43,464);
 const map=new T.CanvasTexture(sign);map.colorSpace=T.SRGBColorSpace;
 const signBox=new T.Mesh(new T.PlaneGeometry(5.2,.89),new T.MeshStandardMaterial({map,roughness:.72}));
 signBox.position.set(sx,3.12,near+9.92);root.add(signBox);
 for(const s of [-1,1])b('trim',C.metal,sx+s*3.4,1.37,sz+.66,.11,2.66,.14);
 b('roof',C.metal,sx,2.71,sz+.29,7.25,.17,1.44);
 for(let k=0;k<8;k++)b('trim',0x576867,sx+(k-3.5)*.81,2.62,sz+.29,.053,.08,1.38);
 pavement(sx,sz-1.42,6.9,2.9,0xa89b83,.035);
 for(const side of [-1,1]){
  for(let i=0;i<9;i++){
   const x=-X*.96+i*X*.236+(rand()-.5)*3;
   const z=side<0?far+.9+rand()*2.9:near+8+rand()*6;
   if(side>0&&x>X*.41&&x<X*.90)continue;
   tree(x,z,5.7+rand()*2.5,i+side,true);
  }
  for(const q of [-1,1]){
   tree(side*(X+11.25+rand()*2),q*(Z*.6+3),5.4+rand()*2,side+q,true);
  }
 }
 hedge(-X*.70,far-2.9,X*.49);
 hedge(X*.48,far-2.9,X*.57);
 hedge(-X*.58,near+10,X*.5);
 // Folded sheet details and an actual spectator apron visually anchor the stand.
 if(p.stands>0){
  const wallZ=B+Math.max(4,p.rows*.84+.72), roofY=p.rows*.84*Math.tan(p.rake*Math.PI/180)*p.height+3.45;
  for(let i=-Math.floor(X/3.1);i<=Math.floor(X/3.1);i++){
   if(Math.abs(i)<1.2)continue;
   const x=i*3.1;
   b('masonry',C.wall,x,.49,wallZ+.22,2.88,.89,.26);
   b('stone',0xb1aaa0,x,.11,wallZ+.39,2.98,.2,.11);
   b('trim',C.metal,x,.98,wallZ+.36,2.97,.10,.20);
   b('steel',0x5c696b,x+1.44,.55,wallZ+.40,.051,1.02,.08);
   if(p.roof!=='open') b('roof',C.roof,x,roofY-.42,wallZ-.50,2.92,.17,.18,0,i%2===0?.025:-.025);
  }
  shade(0,wallZ-.95,p.length*.98,Math.max(6,p.rows*.75),0);
 }
 function grain(kind){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');g.fillStyle='#dedbd4';g.fillRect(0,0,128,128);
  let seed=kind==='roof'?17:77;
  for(let i=0;i<6300;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   g.fillStyle=(i%3===0?'#aaa29e42':i%3===1?'#ffffff4d':'#7a756926');
   g.fillRect(seed%128,(seed>>>15)%128,1+(i%11===0),1+(i%7===0));
  }
  if(kind==='roof')for(let j=2;j<128;j+=10){
   g.fillStyle='#66595037';g.fillRect(0,j,128,1);
   for(let i=(j%3)*7;i<128;i+=18)g.fillRect(i,j+1,1,8);
  }
  const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m;
 }
 // Contact decals share one canvas and one draw call; no per-light shadow map.
 const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:cast?(dusk?.86:.67):.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),contact.length);
 shadows.name='Ombres de contact peintes';
 for(let i=0;i<contact.length;i++){
  const [x,z,w,d,r]=contact[i];
  dummy.position.set(x,.081,z);dummy.rotation.set(-Math.PI/2,0,r,'YXZ');dummy.scale.set(w,d,1);dummy.updateMatrix();shadows.setMatrixAt(i,dummy.matrix);
 }
 shadows.computeBoundingSphere();root.add(shadows);
 for(const {geo,kind,items} of batch.values()){
  const treeMap=kind==='trees'&&assets.tree?new T.Texture(assets.tree):null;
  if(treeMap){treeMap.colorSpace=T.SRGBColorSpace;treeMap.anisotropy=4;treeMap.needsUpdate=true;}
  const map=kind==='masonry'||kind==='roof'?grain(kind):null;
  const m=treeMap?new T.MeshBasicMaterial({map:treeMap,side:T.DoubleSide,alphaTest:.39}):new T.MeshStandardMaterial({map,roughness:kind==='glass'?(wet?.20:.36):kind==='roof'?.65:.91,metalness:kind==='steel'?.28:0,emissive:kind==='window'?0xd98643:0,emissiveIntensity:kind==='window'?.88:0});
  const mesh=new T.InstancedMesh(geo,m,items.length);mesh.name='Détail '+kind;
  items.forEach(([a,col],i)=>{mesh.setMatrixAt(i,a);mesh.setColorAt(i,col);});
  mesh.computeBoundingSphere();root.add(mesh);
 }
 return root;
}
export function groundSky(){
 const m=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{top:{value:new T.Color()}, horizon:{value:new T.Color()},warm:{value:new T.Color()}, cloud:{value:.55}, glow:{value:.1}},
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 v; uniform vec3 top,horizon,warm; uniform float cloud,glow;
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
  void main(){
   vec3 d=normalize(v);float y=max(.0,d.y);vec3 col=mix(horizon,top,smoothstep(.04,.77,y));
   vec2 p=d.xz*vec2(2.4,4.)/(y+.18);float c=n(p)*.58+n(p*2.15)*.27+n(p*4.2)*.15;
   col=mix(col,warm,smoothstep(.49,.82,c)*cloud*smoothstep(.01,.12,y));
   float r=distance(d,normalize(vec3(-.69,.29,-.66)));
   col+=warm*glow*(.17/(r+.07)+.95*(1.-smoothstep(.017,.023,r)));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`
 });
 const mesh=new T.Mesh(new T.SphereGeometry(640,24,16),m);mesh.renderOrder=-15;mesh.frustumCulled=false;mesh.visible=false;
 return mesh;
}
export function tuneGroundSky(s,time,weather){
 const night=time==='night',dusk=time==='dusk',mist=weather==='mist',rain=weather==='rain';
 const color=night?0x22334b:mist?0xb7bbb4:rain?0x9caab2:dusk?0xf0c6a9:0xc2dad7;
 const u=s.material.uniforms;
 u.top.value.set(night?0x101c34:mist?0xa9b8b6:rain?0x667888:dusk?0x547894:0x709cac);
 u.horizon.value.set(color);
 u.warm.value.set(night?0x7487a2:mist?0xc1bdb5:rain?0xbfc6c9:dusk?0xffc28e:0xf2eee3);
 u.cloud.value=mist?.1:rain?.56:night?.14:.38;
 u.glow.value=night||rain||mist?0:dusk?.59:.1;
 return new T.FogExp2(mist?color:rain?color:night?color:dusk?0xcbc3ad:0xc2dad7,mist?.016:rain?.006:dusk?.00265:.00225);
}
