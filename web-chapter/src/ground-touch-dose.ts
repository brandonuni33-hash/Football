/** Extra exit speed applied once, at a verified ground contact. The
 * selected direction and friction between touches remain unchanged. */
export function groundTouchPace(vx:number,vz:number,dx:number,dz:number,px:number,pz:number,ix:number,iz:number,decel:number,extra:number,limit=1.58){
 const speed=Math.hypot(vx,vz),range=Math.hypot(dx,dz)
 if(extra<=0||speed<.10||range<.19||range>=.51)return speed
 const nx=vx/speed,nz=vz/speed
 if(nx*ix+nz*iz<.58||(nx*dx+nz*dz)/range<-.13)return speed
 const window=.167
 const rx=dx-px*window,rz=dz-pz*window
 // Maximum extra roll in the chosen direction while the carrier can
 // still reach the next touch. Do not bend or pull back the ball.
 const projection=rx*nx+rz*nz,side2=Math.max(0,rx*rx+rz*rz-projection*projection)
 const reachable=.515
 if(side2>=reachable*reachable)return speed
 const maxRoll=Math.sqrt(reachable*reachable-side2)-projection
 const loss=Math.max(0,decel)*window
 // Invert the travel equation assuming the existing ground deceleration.
 const paceCap=maxRoll<=0?0:maxRoll<loss*window*.5?
  Math.sqrt(2*decel*maxRoll):maxRoll/window+loss*.5
 const feather=Math.max(0,Math.min(1,(.51-range)/.085))
 return speed+Math.max(0,Math.min(extra*feather,paceCap-speed,limit-speed))
}
