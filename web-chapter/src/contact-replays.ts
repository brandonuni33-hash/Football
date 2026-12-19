const TAU=Math.PI*2
export type Replay={label:string;ball?:[number,number];stick:number;count:number;heading:(tick:number)=>number;moving?:(tick:number)=>boolean}
const circle=(stick:number):Replay=>({label:'Cercle '+(stick*100).toLocaleString('fr-FR')+' %',ball:[.37,.145],stick,count:210,heading:i=>i<30?0:(i-29)/180*TAU})
const turn=(angle:number):Replay=>({label:'Virages ±'+angle+'°',stick:.18,count:130,heading:i=>i<26?0:i<75?angle*Math.PI/180:-angle*Math.PI/180})
export const contactReplays={
 'course':{label:'Course · allure régulière',stick:.84,count:156,heading:()=>0},
 'sprint':{label:'Accélération et sprint',stick:1,count:162,heading:()=>0},
 'feinte-dg':{label:'Feinte droite → gauche',stick:0,count:55,heading:()=>0},
 'feinte-gd':{label:'Feinte gauche → droite',stick:0,count:55,heading:()=>0},
 'fin':{label:'Toucher fin et sortie',stick:.18,count:119,heading:i=>i<=63?0:Math.PI/4,moving:i=>i>=39},
 line:{label:'Départ droit · 10 %',stick:.10,count:165,heading:()=>0},
 'offset13':{label:'Départ décalé −8 cm · 13 %',ball:[.405,-.08],stick:.13,count:90,heading:()=>0},
 'offset18':{label:'Départ décalé −8 cm · 18 %',ball:[.405,-.08],stick:.18,count:90,heading:()=>0},
 circle055:circle(.055),circle09:circle(.09),circle214:circle(.214),
 diagonal:{label:'Diagonale · 45°',stick:.18,count:110,heading:()=>Math.PI/4},
 turn45:turn(45),turn90:turn(90),
 'angle-vif':{label:'Virage vif à 90°',stick:.17,count:176,heading:i=>i<58?0:i<110?Math.PI/2:-Math.PI/4},
 'lateraux':{label:'Pas latéraux gauche / droite',stick:.13,count:160,heading:i=>i<28?0:((Math.floor((i-28)/34)%2===0)?Math.PI/2:-Math.PI/2)},
 'frein-tour':{label:'Arrêt, puis départ 135°',stick:.18,count:166,heading:i=>i<70?0:Math.PI*.75,moving:(i:number)=>i<57||i>=79},
 stop:{label:'Arrêt / reprise',stick:.18,count:155,heading:()=>0,moving:(i:number)=>i<48||i>=102},
} satisfies Record<string,Replay>
export type ReplayId=keyof typeof contactReplays
export function replaySample(id:ReplayId,tick:number){
 const r=contactReplays[id] as Replay
 const a=r.heading(tick), m=tick<r.count&&(!r.moving||r.moving(tick))?r.stick:0
 return {x:m*Math.cos(a),z:m*Math.sin(a)}
}
