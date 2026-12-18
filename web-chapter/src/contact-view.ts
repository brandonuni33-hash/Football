import { ArrowHelper,BoxGeometry,BufferGeometry,EdgesGeometry,Group,Line,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,Scene,SphereGeometry,Vector3,type Quaternion } from 'three'
import {BOOT_CORE} from './contact-foundation'
const up=new Vector3(0,1,0)
export function contactView(scene:Scene){
 const group=new Group()
 const marker=(color:number,r:number)=>{
  const item=new Mesh(new SphereGeometry(r,12,8),new MeshBasicMaterial({color,depthTest:false}))
  group.add(item);item.renderOrder=99;return item
 }
 const support=marker(0xffcc48,.053),leather=marker(0xdb78ff,.027),surface=marker(0x56f7e1,.026),impact=marker(0xff875c,.027)
 const boot=new LineSegments(new EdgesGeometry(new BoxGeometry((BOOT_CORE[0]+BOOT_CORE[3])*2,(BOOT_CORE[1]+BOOT_CORE[3])*2,(BOOT_CORE[2]+BOOT_CORE[3])*2)),new LineBasicMaterial({color:0x5ab6ff,depthTest:false}))
 const arrow=new ArrowHelper(up,new Vector3(),.36,0xff875c,.10,.061)
 const normal=new ArrowHelper(up,new Vector3(),.16,0x56f7e1,.05,.035)
 const line=new Line(new BufferGeometry().setFromPoints([new Vector3(),new Vector3()]),new LineBasicMaterial({color:0x9dfa6d,depthTest:false}))
 group.add(boot,arrow,normal,line);scene.add(group);group.visible=false
 return {group,show(basis:{center:Vector3;rotation:Quaternion}|undefined, plant:Vector3|undefined,shoe:Vector3|undefined,pad:Vector3|undefined,axis:Vector3|undefined,ball:Vector3,prediction:Vector3|undefined,hit:Vector3|undefined,force:Vector3|undefined){
  group.visible=true
  boot.visible=!!basis;if(basis){boot.position.copy(basis.center);boot.quaternion.copy(basis.rotation)}
  support.visible=!!plant;if(plant)support.position.copy(plant).setY(.021)
  leather.visible=!!shoe;if(shoe)leather.position.copy(shoe)
  surface.visible=normal.visible=!!pad&&!!axis;if(pad&&axis){surface.position.copy(pad);normal.position.copy(pad);normal.setDirection(axis)}
  line.visible=!!prediction;if(prediction){const p=line.geometry.attributes.position;p.setXYZ(0,ball.x,ball.y,ball.z);p.setXYZ(1,prediction.x,prediction.y,prediction.z);p.needsUpdate=true;p.count>0&&line.geometry.computeBoundingSphere()}
  impact.visible=arrow.visible=!!hit&&!!force;if(hit&&force){impact.position.copy(hit);arrow.position.copy(hit);const size=force.length();arrow.setDirection(force.clone().normalize());arrow.setLength(Math.min(.64,.13+size*1.6),.10,.061)}
 }}
}
