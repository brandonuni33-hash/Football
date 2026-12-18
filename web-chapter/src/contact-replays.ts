const TAU=Math.PI*2
export type Replay={label:string;ball?:[number,number];stick:number;count:number;heading:(tick:number)=>number;moving?:(tick:number)=>boolean}
const circle=(stick:number):Replay=>({label:'Cercle '+(stick*100).toLocaleString('fr-FR')+' %',ball:[.37,.145],stick,count:210,heading:i=>i<30?0:(i-29)/180*TAU})
const turn=(angle:number):Replay=>({label:'Virages ±'+angle+'°',stick:.18,count:130,heading:i=>i<26?0:i<75?angle*Math.PI/180:-angle*Math.PI/180})
export const contactReplays={
 line:{label:'Départ droit · 10 %',stick:.10,count:165,heading:()=>0},
 'offset13':{label:'Départ décalé −8 cm · 13 %',ball:[.405,-.08],stick:.13,count:90,heading:()=>0},
 'offset18':{label:'Départ décalé −8 cm · 18 %',ball:[.405,-.08],stick:.18,count:90,heading:()=>0},
 circle055:circle(.055),circle09:circle(.09),circle214:circle(.214),
 diagonal:{label:'Diagonale · 45°',stick:.18,count:110,heading:()=>Math.PI/4},
 turn45:turn(45),turn90:turn(90),
 stop:{label:'Arrêt / reprise',stick:.18,count:155,heading:()=>0,moving:(i:number)=>i<48||i>=102},
} satisfies Record<string,Replay>
export type ReplayId=keyof typeof contactReplays
export function replaySample(id:ReplayId,tick:number){
 const r=contactReplays[id] as Replay
 const a=r.heading(tick), m=tick<r.count&&(!r.moving||r.moving(tick))?r.stick:0
 return {x:m*Math.cos(a),z:m*Math.sin(a)}
}
