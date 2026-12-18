// Three.js sanitizes GLTF node bindings by removing dots.
export const glbName=n=>n.replace(/[. :\[\]\/]/g,'')
// Two-circle intersection. Preserve original pole and clamp only unreachable ankle targets.
export function kneeTarget(h,foot,pole,a,b,outKnee,outFoot){
 const d=foot.clone().sub(h),length=d.length()
 if(length<1e-7)return false
 d.divideScalar(length)
 const projected=pole.clone().sub(h);projected.addScaledVector(d,-projected.dot(d))
 if(projected.lengthSq()<1e-10)return false
 projected.normalize()
 const l=Math.max(Math.abs(a-b)+1e-5,Math.min(length,a+b-1e-5))
 const along=(a*a-b*b+l*l)/(2*l),height=Math.sqrt(Math.max(0,a*a-along*along))
 outFoot.copy(h).addScaledVector(d,l)
 outKnee.copy(h).addScaledVector(d,along).addScaledVector(projected,height)
 return true
}
