import type {Side} from './contact-target'

export type FootProfile={dominantFoot:Side;weakFootRating:number}
export const defaultFootProfile:FootProfile={dominantFoot:-1,weakFootRating:67}
export const footProfileKey='stp.lab.foot-profile.v1'
export const footRating=(value:number)=>Number.isFinite(value)?Math.min(99,Math.max(1,Math.round(value))):defaultFootProfile.weakFootRating

export function readFootProfile(storage:Pick<Storage,'getItem'>):FootProfile{
 try{
  const v=JSON.parse(storage.getItem(footProfileKey)??'null')
  if(v?.dominantFoot===-1||v?.dominantFoot===1)
   return {dominantFoot:v.dominantFoot,weakFootRating:footRating(v.weakFootRating)}
 }catch{}
 return {...defaultFootProfile}
}

/** No alternating and no cross-over: prefer the habitual boot at walking pace,
 * but only if it can present the requested surface without crossing the other. */
export function canCarryWithDominant(lane:number,forward:number,gap:number,exit:number,
 directionReversal:boolean,dominantLoaded:boolean,weakQuality:number):boolean{
 if(forward<.045||gap>.49||directionReversal)return false
 const nearBoth=weakQuality>.87&&dominantLoaded&&lane<.043
 if(nearBoth)return false
 return lane>(exit>.26?.086:-.102)
}
