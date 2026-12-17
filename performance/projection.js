// Low-cost view for browsers without WebGL 2. Draw the animated rig produced by
// the same mixer and foot solver, without integrating another physics clock.
import { Vector3 } from 'three'
import { createActor, loadActors } from './game/src/actors'
import { makeProbe } from './diagnostics.js'

export async function projection(el) {
  window.stpStartup.done('Vue légère')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Affichage indisponible. Ouvre le lien dans Safari ou Chrome.')
  await loadActors()
  window.stpStartup.done('Équipe')
  const actors = Array.from({length:8}, (_, i) => createActor(i))
  const probe = makeProbe(actors)
  const rigs = actors.map(({root}) => {
    const joints = {}
    root.traverse(node => { if (node.isBone) joints[node.name] = node })
    return joints
  })
  el.prepend(canvas)
  const pos = new Vector3()
  let w, h, k, cx, cy, tilt, sin, cos, ox, oz
  const screen = ({x,y,z}) => {
    const dx = x - ox, dz = z - oz
    const depth = dx * sin + dz * cos
    return [cx + k * (dx * cos - dz * sin), cy + k * (tilt * depth - y * Math.sqrt(1 - tilt*tilt)), depth]
  }
  const ground = (x,z) => screen({x,y:0,z})
  function line(a,b,width,color) {
    ctx.strokeStyle = color
    ctx.lineWidth = Math.max(1,width*k)
    ctx.beginPath()
    ctx.moveTo(a[0],a[1])
    ctx.lineTo(b[0],b[1])
    ctx.stroke()
  }
  function dot(p,r,color,ratio=1,outline=0) {
    ctx.beginPath()
    ctx.ellipse(p[0],p[1],k*r,k*r*ratio,0,0,2*Math.PI)
    if (outline) {
      ctx.lineWidth = Math.max(1,outline*k)
      ctx.strokeStyle = color
      ctx.stroke()
    } else {
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  function pitch() {
    ctx.fillStyle = '#112527'
    ctx.fillRect(0,0,w,h)
    const [x,y] = ground(-16,-8)
    for (let i=0;i<16;i++) {
      ctx.fillStyle = i%2 ? '#237154' : '#20694e'
      ctx.fillRect(x+2*i*k,y,k*2+0.5,k*16*tilt)
    }
    const mark = '#ccedda'
    ctx.lineWidth = Math.max(1,k*0.058)
    ctx.strokeStyle = mark
    ctx.strokeRect(x,y,k*32,k*16*tilt)
    line(ground(0,-8),ground(0,8),0.06,mark)
    dot(ground(0,0),2.6,mark,tilt,0.06)
    for (const d of [-1,1]) {
      ctx.strokeRect(...ground(16*d,-4.5).slice(0,2),-4.1*d*k,9*k*tilt)
      ctx.strokeRect(...ground(16*d,-2.23).slice(0,2),0.8*d*k,4.46*k*tilt)
      line(ground(16*d,-2.23),ground(16*d,2.23),0.12,'white')
    }
  }
  function drawActor(i, main, bones, feet, play) {
    const a=actors[i], root=a.root, rig=rigs[i]
    root.updateMatrixWorld(true)
    const joint=(name,y=0,z=0)=>screen(pos.set(0,y,z).applyMatrix4(rig[name].matrixWorld))
    const center=ground(root.position.x,root.position.z)
    dot(center,0.38,'#06101b66',tilt)
    if (play && main) dot(center,0.49,'#dcff66',tilt,0.055)
    if (!play && feet && main) a.feet.forEach((f,j)=>dot(ground(f.x,f.z),0.11,j?'#43dfff':'#caff69',tilt,0.025))
    const size=root.scale.y
    const shirt=main?'#a6ef38':i===6?'#36e8b3':i===7?'#ffc03a':i<3?'#49acff':'#ff6251'
    const shorts=main?'#202737':i<3?'#122c60':'#601931'
    const skin=['#c9875f','#794734','#a46c4b','#c9875f','#edb78f','#794734','#c9875f','#a46c4b'][i]
    const links=[]
    const limb=(a,b,r,c)=>links.push({a,b,r:r*size,c})
    const hips=joint('hips'), chest=joint('chest'), neck=joint('neck')
    limb(hips,chest,0.32,shirt)
    limb(chest,neck,0.26,shirt)
    for (const side of ['left_','right_']) {
      const arm=joint(side+'upper_arm'),elbow=joint(side+'lower_arm'),hand=joint(side+'hand')
      const hip=joint(side+'upper_leg'),knee=joint(side+'lower_leg'),foot=joint(side+'foot')
      limb(neck,arm,0.135,shirt)
      limb(arm,elbow,0.09,skin)
      limb(elbow,hand,0.075,skin)
      limb(hips,hip,0.19,shorts)
      limb(hip,knee,0.147,shorts)
      limb(knee,foot,0.10,shirt)
      limb(foot,joint(side+'foot',-0.032,0.15),0.086,'#f3f6f7')
    }
    const head=joint('head',0.085)
    links.sort((a,b)=>a.a[2]+a.b[2]-b.a[2]-b.b[2])
    for (const l of links) line(l.a,l.b,l.r+0.024*size,'#11212c')
    for (const l of links) line(l.a,l.b,l.r,l.c)
    dot(head,0.115*size,skin,1.14)
    dot(joint('head',0.158,-0.025),0.115*size,'#201e29',0.76)
    if (bones && main && !play) {
      for (const l of links) {
        line(l.a,l.b,0.01,'#f2fcff')
        dot(l.b,0.018,'#23daff')
      }
      line(neck,head,0.01,'#f2fcff')
    }
  }
  function render({play,index,dual,bones,feet,wide,yaw,p,b,zoom,clip}) {
    const ratio = Math.min(devicePixelRatio,1.5)
    w=el.clientWidth
    h=el.clientHeight
    if (canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)) {
      canvas.width=Math.round(w*ratio)
      canvas.height=Math.round(h*ratio)
      ctx.setTransform(ratio,0,0,ratio,0,0)
      ctx.lineCap='round'
    }
    ctx.clearRect(0,0,w,h)
    cx=w/2
    cy=h*(play?0.48:0.51)
    tilt=play?0.74:0.19
    sin=play?0:Math.sin(yaw)
    cos=play?1:Math.cos(yaw)
    ox=play&&!wide?Math.max(-12,Math.min(12,p.x+1.25)):0
    oz=play&&!wide?p.z*0.72:0
    k=play?(wide?Math.min(w/35,h/16):Math.min(w/10,h/9)):zoom*Math.min(w/(dual?3.5:1.9),h/2.42)
    if(play) pitch()
    else {
      cy+=0.84*k
      for(const r of [0.85,1.03,1.07,1.7,2.6]) dot(ground(0,0),r,'#426476',tilt,0.006)
    }
    actors.map((a,i)=>i).filter(i=>actors[i].root.visible)
      .sort((i,j)=>screen(actors[i].root.position)[2]-screen(actors[j].root.position)[2])
      .forEach(i=>drawActor(i,i===index,bones,feet,play))
    if (b) {
      dot(ground(b.x,b.z),0.142,'#06101b77',tilt)
      dot(screen(b),Math.max(4/k,0.126),'#142532')
      dot(screen(b),Math.max(3/k,0.106),'#fff')
      dot(screen(b),0.04,'#142532')
      if (!play && feet) {
        const surface=clip==='shoot'?'laces':clip==='shield'?'sole':'inside'
        const contact=probe(index,-1,surface,b)
        dot(screen(contact.point),0.022,contact.aligned?'#d2fc58':'#ffbf55')
      }
    }
  }
  return {lite:true,actors,render,select:i=>actors[i],renderer:{domElement:canvas},eco(){}}
}
