// Fixed dimensions of the 3v3 pitch, borders included.
// Rebuild static maps and the street prop with node tools/city.mjs.
import {chromium} from 'playwright'
import localChrome from '@sparticuz/chromium'
import {writeFile} from 'node:fs/promises'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
const browser = await chromium.launch({executablePath:process.env.CHROMIUM || await localChrome.executablePath(), args:['--no-sandbox']})
const page=await browser.newPage()
const assets=await page.evaluate(()=>{
  let seed=2984
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(rnd()*a.length)]
  const maps={}
  const canvas=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a.getContext('2d',{willReadFrequently:true})}
  const save=(name,c,q=.84)=>maps[name]=c.canvas.toDataURL('image/webp',q).split(',')[1]
  function grain(c,amount=10){
    const {width:w,height:h}=c.canvas,im=c.getImageData(0,0,w,h),d=im.data
    for(let i=0;i<d.length;i+=4){
      const v=(rnd()+rnd()-1)*amount
      d[i]+=v;d[i+1]+=v;d[i+2]+=v
    }
    c.putImageData(im,0,0)
  }
  // Multiscale variation layered on a painted mineral surface.
  const c=canvas(2048,1024)
  c.save();c.translate(1024,512);c.scale(2048/33.6,1024/17.8)
  const l=15.82,w=7.92
  c.fillStyle='#874938';c.fillRect(-18,-10,36,20)
  c.fillStyle='#4b7176';c.fillRect(-l,-w,l*2,w*2)
  c.lineWidth=.085;c.strokeStyle='#eee2bc'
  function ring(x,y,r,fill=false,a=0,b=Math.PI*2){
    c.beginPath();c.arc(x,y,r,a,b)
    if(fill)c.fill()
    c.stroke()
  }
  c.strokeRect(-l,-w,l*2,w*2)
  c.fillStyle='#3c6068';ring(0,0,2.7,true)
  c.fillStyle='#ebddbd';ring(0,0,.115,true)
  c.beginPath();c.moveTo(0,-w);c.lineTo(0,w);c.stroke()
  for(let i=0;i<2;i++){
    c.rotate(Math.PI)
    c.fillStyle='#3b5f67'
    c.beginPath();c.moveTo(l,-4.9);c.lineTo(l-3.7,-4.9);c.arcTo(l-4.3,-4.9,l-4.3,-4,.64);c.lineTo(l-4.3,4);c.arcTo(l-4.3,4.9,l-3.7,4.9,.64);c.lineTo(l,4.9);c.closePath();c.fill();c.stroke()
    c.fillStyle='#efe6c7';ring(l-3,0,.1,true)
    ring(l-3,0,2.45,false,Math.PI-.998,Math.PI+.998)
    ring(l,w,.56,false,Math.PI,1.5*Math.PI);ring(l,-w,.56,false,.5*Math.PI,Math.PI)
  }
  c.restore()
  for(let n=0;n<6;n++){
    const m=8<<n,t=canvas(m*2,m),v=t.createImageData(m*2,m)
    for(let i=0;i<v.data.length;i+=4){v.data[i]=v.data[i+1]=v.data[i+2]=rnd()*256;v.data[i+3]=255}
    t.putImageData(v,0,0)
    c.globalCompositeOperation='overlay';c.globalAlpha=.085;c.drawImage(t.canvas,0,0,2048,1024)
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over'
  for(let i=0;i<28;i++){
    let x=rnd()*2048,y=rnd()*1024,dir=rnd()*6.283
    c.strokeStyle='#11233a55';c.lineWidth=.4+rnd()*.8;c.beginPath();c.moveTo(x,y)
    for(let j=0;j<20;j++){dir+=(rnd()-.5)*1.3;x+=Math.cos(dir)*rnd()*14;y+=Math.sin(dir)*rnd()*14;c.lineTo(x,y)}
    c.stroke()
  }
  for(let i=0;i<5000;i++){
    c.strokeStyle=pick(['#16222d32','#f5e1b720','#06142622']);c.beginPath()
    const t=rnd()*6.28
    c.lineWidth=rnd()*2.2;c.arc(2048*rnd(),1024*rnd(),5+90*rnd(),t,t+rnd()*.43);c.stroke()
  }
  for(let j=0;j<18000;j++){
    const y=rnd()*1024, x=645+.7*y+(rnd()+rnd()-1)*340
    c.fillStyle='rgba(255,210,149,'+rnd()*.085+')';c.fillRect(x,y,1+rnd()*24,1+rnd()*2)
  }
  grain(c,32)
  // Low raking shadows of railings, trees, a lamp and the corner buildings.
  const s=canvas(2048,1024);s.fillStyle='#15223c'
  function shadow(x,y,h,width){
    s.strokeStyle='#15223c';s.lineWidth=width;s.beginPath();s.moveTo(x,y);s.lineTo(x+h*1.14,y+h);s.stroke()
  }
  s.fillRect(0,0,2048,37)
  for(let i=0;i<17;i++)shadow(i*125+26,31,188,4)
  s.fillRect(0,214,2048,5)
  for(let i=0;i<9;i++)shadow(28,i*120+18,222,5)
  s.fillRect(0,0,69,1024);s.fillRect(250,0,4,1024)
  shadow(1436,-28,395,6);s.fillRect(1854,360,61,12)
  s.beginPath();s.moveTo(0,0);s.lineTo(172,0);s.lineTo(1200,1024);s.lineTo(0,1024);s.fill()
  for(const [x,y] of [[-60,690],[32,940],[426,75],[1620,8],[1982,84],[2100,580]]){
    for(let i=0;i<76;i++){
      const a=x+(rnd()-.5)*404,b=y+(rnd()-.5)*270
      for(let j=0;j<79;j++){
        s.beginPath();s.ellipse(a+(rnd()+rnd()-1)*90,b+(rnd()+rnd()-1)*50,rnd()*12,rnd()*6,rnd()*3,0,Math.PI*2);s.fill()
      }
    }
  }
  c.globalAlpha=.51;c.filter='blur(3px)';c.drawImage(s.canvas,0,0);c.filter='none';c.globalAlpha=1
  const g=c.createLinearGradient(0,0,2048,850)
  g.addColorStop(0,'#1c274250');g.addColorStop(.47,'#ffa25b10');g.addColorStop(1,'#00112836')
  c.fillStyle=g;c.fillRect(0,0,2048,1024)
  save('bitume',c,.69)
  const walls=canvas(1536,1024)
  for(let k=0;k<3;k++){
    const x0=k*512
    walls.fillStyle=['#b5a99c','#e4cda8','#be7960'][k];walls.fillRect(x0,0,512,1024)
    for(let i=0;i<300;i++){
      walls.fillStyle=pick(['#36384308','#291e1a09','#efd7ae0d'])
      walls.fillRect(x0+Math.floor(rnd()*501),rnd()*1024,1+rnd()*8,rnd()*443)
    }
    for(let floor=0;floor<6;floor++){
      const y=floor*170+5
      walls.fillStyle='#49372e33';walls.fillRect(x0,y,512,4);walls.fillStyle='#fff0c144';walls.fillRect(x0,y+4,512,3)
      for(let col=0;col<3;col++){
        const x=x0+col*170+31,top=y+27
        walls.fillStyle='#52372a55';walls.fillRect(x-4,top-5,118,116)
        walls.fillStyle='#f0e2c9';walls.fillRect(x,top,108,109)
        for(let i=0;i<2;i++){
          walls.fillStyle=pick(['#4d5157','#455363','#282f40','#f7bc76','#524746','#343442','#696875'])
          walls.fillRect(x+4+i*52,top+4,48,100)
          walls.fillStyle='#ccd2e22b';walls.fillRect(x+4+i*52,top+4,48,27)
          if(rnd()<.6){walls.fillStyle='#f0ceb160';walls.fillRect(x+4+i*52,top+4,16,100)}
        }
        const shut=pick([0,0,0,8,12,30,62,102])
        walls.fillStyle='#c2b8a4';walls.fillRect(x+3,top+3,102,shut)
        walls.fillStyle='#2e303c27';for(let j=2;j<shut;j+=4)walls.fillRect(x+3,top+3+j,102,1)
        walls.fillStyle='#0f192a55';walls.fillRect(x,top,108,10);walls.fillRect(x,top,8,109)
        walls.fillStyle='#2e303c44';walls.fillRect(x-6,top+108,120,13);walls.fillStyle='#eee2c9';walls.fillRect(x-6,top+107,120,6)
      }
    }
    const haze=walls.createLinearGradient(0,0,0,1024)
    haze.addColorStop(0,'#ffb96a19');haze.addColorStop(1,'#2b374cc6')
    walls.fillStyle=haze;walls.fillRect(x0,0,512,1024)
  }
  grain(walls,11);save('facades',walls,.7)
  const t=canvas(768,768)
  function twig(x,y,len,dir,depth){
    const a=x+len*Math.cos(dir),b=y+len*Math.sin(dir)
    t.lineWidth=depth*depth*.8;t.strokeStyle='#392d2b'
    t.beginPath();t.moveTo(x,y);t.lineTo(a,b);t.stroke()
    if(depth>1)for(let i=-1;i<=1;i++)twig(a,b,len*(.62+rnd()*.16),dir+i*.58+(rnd()-.5)*.49,depth-1)
    else{
      const ly=b/768,l=14+rnd()*13+Math.max(0,.58-ly)*31
      for(let i=0;i<240;i++){
        const dx=(rnd()+rnd()-1)*58,dy=(rnd()+rnd()-1)*48
        t.fillStyle='hsl('+(48+rnd()*38)+' 36% '+(l+Math.max(0,-dx-dy)*.39-ly*7)+'%)'
        t.beginPath();t.ellipse(a+dx,b+dy,2+rnd()*7,2+rnd()*4,rnd()*Math.PI,0,Math.PI*2);t.fill()
      }
    }
  }
  twig(385,768,173,-1.55,6);save('platane',t,.75)
  return maps
})
await browser.close()
for (const [k,v] of Object.entries(assets))await writeFile('public/city/'+k+'.webp',Buffer.from(v,'base64'))
// Unbranded hatchback. All materials encoded as vertex colours for instancing.
const pieces=[]
function add(g,c,x,y,z){
  g=g.index?g.toNonIndexed():g
  g.translate(x,y,z)
  const n=g.attributes.position.count, col=new T.Color(c)
  g.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:n},()=>col.toArray()).flat(),3))
  pieces.push(g)
}
const box=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z)
const white=0xefe9e1, trim=0x232839, glass=0x485773
box(0,.485,0,3.8,.46,1.67,white)
box(0,.29,0,3.86,.13,1.72,trim)
box(0,.755,0,3.65,.18,1.65,white)
const pane=new T.BoxGeometry(3,.63,1.59)
for(let i=0;i<24;i++){
  const p=pane.attributes.position
  if(p.getY(i)>0){p.setX(i,p.getX(i)*.77-.17);p.setZ(i,p.getZ(i)*.91)}
}
pane.computeVertexNormals();add(pane,glass,-.24,1.105,0)
box(-.41,1.435,0,2.38,.066,1.5,white)
for(let i of [-1,1]){
  box(-.33,1.1,.77*i,.11,.62,.06,trim)
  box(-1.51,1.1,.77*i,.11,.62,.06,white)
  box(.73,.966,.9*i,.22,.11,.19,white)
  box(.97,.64,.84*i,.013,.5,.01,trim);box(-.32,.64,.84*i,.013,.5,.01,trim)
  box(-.19,.74,.84*i,.15,.037,.023,trim)
  box(-1.28,.74,.84*i,.15,.037,.023,trim)
  box(-1.906,.604,.624*i,.057,.18,.4,0xa11b11)
  box(1.906,.665,.605*i,.057,.12,.43,0xf5c686)
  for(let j of [-1,1]){
    add(new T.CylinderGeometry(.325,.325,.206,12).rotateX(Math.PI/2),0x151925,1.28*j,.325,.824*i)
    add(new T.CylinderGeometry(.204,.204,.016,12).rotateX(Math.PI/2),0x939496,1.28*j,.325,.932*i)
    add(new T.CylinderGeometry(.13,.13,.017,8).rotateX(Math.PI/2),0x47535e,1.28*j,.325,.944*i)
  }
}
box(1.91,.54,0,.03,.19,.78,trim);box(1.93,.492,0,.03,.12,.51,white)
globalThis.FileReader=class { async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()} }
const car=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,roughness:.48}))
car.name='Citadine'
const data=await new GLTFExporter().parseAsync(car,{binary:true})
await writeFile('public/city/citadine.glb',Buffer.from(data))
