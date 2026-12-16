// Some WebKit hosts expose touch events before reporting any touch points.
let observed = false
window.addEventListener('pointerdown', e => { if(e.pointerType==='touch') observed=true },true)
window.addEventListener('touchstart',()=>{observed=true},{capture:true,passive:true})
export function touchscreen(){
 return observed || navigator.maxTouchPoints>0 || matchMedia('(any-pointer:coarse)').matches ||
   ('ontouchstart' in window && !matchMedia('(pointer:fine)').matches)
}
