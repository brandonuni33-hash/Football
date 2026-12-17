export const catalog = [
  {
    "id": "city",
    "name": "City de quartier",
    "length": 32,
    "width": 18,
    "capacity": 0,
    "tiers": 0,
    "roof": "open",
    "color": "#49656a",
    "rows": 0,
    "surface": "asphalt"
  },
  {
    "id": "amateur",
    "setting": "rural",
    "name": "Terrain municipal",
    "length": 100,
    "width": 64,
    "capacity": 350,
    "tiers": 1,
    "roof": "side",
    "color": "#526b83",
    "rows": 4,
    "surface": "grass"
  },
  {
    "id": "academy",
    "setting": "campus",
    "name": "Centre de formation",
    "length": 105,
    "width": 68,
    "capacity": 800,
    "tiers": 1,
    "roof": "side",
    "color": "#426b81",
    "rows": 7,
    "surface": "grass"
  },
  {
    "id": "regional",
    "stands": 3,
    "name": "Stade régional",
    "length": 105,
    "width": 68,
    "capacity": 4500,
    "tiers": 1,
    "roof": "side",
    "color": "#b45d43",
    "rows": 12,
    "surface": "grass"
  },
  {
    "id": "compact",
    "name": "Stade compact",
    "length": 105,
    "width": 68,
    "capacity": 18000,
    "tiers": 1,
    "roof": "ring",
    "color": "#386d83",
    "rows": 22,
    "surface": "grass"
  },
  {
    "id": "munich",
    "name": "Allianz Arena — étude",
    "length": 105,
    "width": 68,
    "capacity": 75024,
    "tiers": 3,
    "roof": "oval",
    "color": "#b62e36",
    "rows": 18,
    "surface": "grass"
  },
  {
    "id": "milan",
    "name": "San Siro — étude",
    "length": 105,
    "width": 68,
    "capacity": 75817,
    "tiers": 3,
    "roof": "towers",
    "color": "#a72d35",
    "rows": 20,
    "surface": "grass"
  },
  {
    "id": "barcelona",
    "name": "Camp Nou — étude historique",
    "length": 105,
    "width": 68,
    "capacity": 99354,
    "tiers": 3,
    "roof": "open",
    "color": "#384c83",
    "rows": 24,
    "surface": "grass"
  },
  {
    "id": "london",
    "name": "Wembley — étude",
    "length": 105,
    "width": 68,
    "capacity": 90000,
    "tiers": 3,
    "roof": "arch",
    "color": "#a22d36",
    "rows": 23,
    "surface": "grass"
  },
  {
    "id": "dortmund",
    "name": "Dortmund — étude",
    "length": 105,
    "width": 68,
    "capacity": 80667,
    "tiers": 2,
    "roof": "steep",
    "color": "#e4bc25",
    "rows": 30,
    "surface": "grass"
  },
  {
    "id": "madrid",
    "name": "Bernabéu — étude",
    "length": 105,
    "width": 68,
    "capacity": null,
    "tiers": 3,
    "roof": "shell",
    "color": "#b4bbc5",
    "rows": 22,
    "surface": "grass"
  },
  {
    "id": "marseille",
    "name": "Vélodrome — étude",
    "length": 105,
    "width": 68,
    "capacity": null,
    "tiers": 2,
    "roof": "wave",
    "color": "#83b6d2",
    "rows": 25,
    "surface": "grass"
  },
  {
    "id": "paris",
    "name": "Parc des Princes — étude",
    "length": 105,
    "width": 68,
    "capacity": null,
    "tiers": 2,
    "roof": "ribs",
    "color": "#324d87",
    "rows": 22,
    "surface": "grass"
  },
  {
    "id": "bordeaux",
    "name": "Stade de Bordeaux — étude",
    "length": 105,
    "width": 68,
    "capacity": null,
    "tiers": 2,
    "roof": "columns",
    "color": "#d3d9dc",
    "rows": 20,
    "surface": "grass"
  },
  {
    "id": "lisbon",
    "name": "Estádio da Luz — étude",
    "length": 105,
    "width": 68,
    "capacity": null,
    "tiers": 2,
    "roof": "ring",
    "color": "#b42b35",
    "rows": 25,
    "surface": "grass"
  },
  {
    "id": "buenosaires",
    "name": "La Bombonera — étude",
    "length": 105,
    "width": 68,
    "capacity": null,
    "tiers": 3,
    "roof": "asymmetric",
    "color": "#d8aa23",
    "rows": 23,
    "surface": "grass"
  }
];
export function validate(p){
 if(!Number.isFinite(p.length)||!Number.isFinite(p.width)||p.length<20||p.length>120||p.width<12||p.width>90) throw Error('Dimensions invalides');
 if(!Number.isInteger(p.tiers)||p.tiers<0||p.tiers>3||!Number.isInteger(p.rows)||p.rows<0||p.rows>40) throw Error('Tribunes invalides');
 if((p.tiers===0)!==(p.rows===0)) throw Error('Gradins incohérents');
 for(const [key,min,max,int] of [['stands',0,4,true],['gap',1.5,20,false],['rake',15,42,false],['height',.8,1.3,false],['fill',0,100,false]]){
  if(p[key]!==undefined&&(!Number.isFinite(p[key])||p[key]<min||p[key]>max||(int&&!Number.isInteger(p[key]))))throw Error('Paramètre hors limites : '+key);
 }
 return p;
}
export function layout(p){
 validate(p);
 const out=[]; const box=(x,y,z,w,h,d,color,angle=0)=>out.push({x,y,z,w,h,d,color,angle});
 const L=p.length/2,W=p.width/2,city=p.surface==='asphalt',gap=city?1.5:8;
 box(0,-.2,0,p.length+2*gap,.4,p.width+2*gap,city?'#59636a':'#426d3b');
 for(let i=0;i<12;i++)box(-L+(i+.5)*p.length/12,.01,0,p.length/12,.025,p.width,city?'#59636a':i%2?'#527d3e':'#628b46');
 const white='#f3f1df',line=.12;
 for(const s of [-1,1]){
 box(0,.04,s*W,p.length,.035,line,white);box(s*L,.04,0,line,.035,p.width,white);
 const gw=city?3:7.32,gh=city?2:2.44;
 for(const k of [-1,1])box(s*L,gh/2,k*gw/2,.12,gh,.12,white);
 box(s*L,gh,0,.12,.12,gw+.12,white);
 if(!city){for(const k of [-1,1])box(s*(L-8.25),.04,k*20.16,16.5,.035,line,white);box(s*(L-16.5),.04,0,line,.035,40.32,white);}
 }
 box(0,.04,0,line,.035,p.width,white);
 const radius=city?3:9.15;
 for(let i=0;i<64;i++){let a=i*Math.PI/32;box(radius*Math.cos(a),.04,radius*Math.sin(a),.12,.035,2*radius*Math.sin(Math.PI/64)+.03,white,-a);}
 if(city){for(const s of [-1,1]){for(let i=0;i<=16;i++)box(-L+i*p.length/16,1.8,s*(W+1),.08,3.6,.08,'#364650');for(let j=0;j<12;j++)box(0,.3+j*.3,s*(W+1),p.length,.025,.025,'#63757b');for(let i=0;i<5;i++){let h=10+i%3*3;box(-L+i*8,h/2,s*(W+10),7,h,7,'#a49b8e');for(let f=1;f<h;f+=2.6)for(let k=-2;k<=2;k+=2)box(-L+i*8+k,f,s*(W+6.45),1.1,1.4,.08,'#46525e');}}}
 const sides=p.roof==='side'?[0]:[0,1,2,3];
 for(const side of sides){
 const end=side>=2,sign=side%2?1:-1,span=end?p.width+2*gap:p.length+2*gap;
 const inner=(end?L:W)+gap;
 const put=(u,y,v,a,b,c,col)=>end?box(sign*v,y,u,c,b,a,col):box(u,y,sign*v,a,b,c,col);
 for(let t=0;t<p.tiers;t++){
 const rows=p.roof==='asymmetric'&&side===1?Math.max(3,Math.floor(p.rows/3)):p.roof==='steep'&&side===2?p.rows+8:p.rows;
 const base=t*(p.rows*.48+3),offset=t*p.rows*.78;
 for(let j=0;j<rows;j++){
 const y=base+j*.48,v=inner+offset+j*.78;
 put(0,y-.18,v,span,.48,.8,'#92999c');
 const count=Math.floor(span/2.5);
 for(let k=0;k<count;k++){if(k%9===0)continue;put(-span/2+(k+.5)*span/count,y+.18,v,span/count*.91,.3,.49,p.color);}
 }
 if(t===p.tiers-1&&p.roof!=='open'){
 const depth=rows*.78+3, height=base+rows*.48+3;
 for(let k=0;k<Math.ceil(span/5);k++){let u=-span/2+(k+.5)*span/Math.ceil(span/5);let wave=p.roof==='wave'?3*Math.sin(k*.45):0;put(u,height+wave,inner+offset+depth/2-2,span/Math.ceil(span/5)+.02,.35,depth,'#d7dce0');if(k%3===0)put(u,(height+wave)/2,inner+offset+depth-2,.35,height+wave,.35,'#9ba5ac');}
 }
 }
 }
 if(p.roof==='towers'||p.roof==='columns'||p.roof==='ribs'){const h=p.tiers*(p.rows*.48+3)+4;for(const s of [-1,1])for(const k of [-1,1])box(s*(L+gap+8),h/2,k*(W+gap+p.tiers*p.rows*.78),p.roof==='towers'?5:1,h,p.roof==='towers'?5:1,'#b3b8ba');}
 if(p.roof==='arch'){const r=L+gap+12;for(let i=0;i<48;i++){let a=(i+.5)*Math.PI/48;box(r*Math.cos(a),35+35*Math.sin(a),-W-gap,3,3,2,'#e1e4e6');}}
 return out;
}
