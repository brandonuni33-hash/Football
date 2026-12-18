import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,copyFileSync} from 'node:fs'
import {join} from 'node:path'
export async function addRig(dir){
 const path=n=>join(dir,n)
 const page=read(path('index.html'),'utf8')
 write(path('studio.html'),page.replace('<nav>','<nav><a style="color:#d2fc58" href="./index.html">Rig</a>'))
 const html=page.slice(0,page.indexOf('<div class="toolbar game">'))
 .replace('STP • Terrain & mouvement','STP Humanoid Rig · Yanis')
 .replace('Performance','Humanoid Rig')
 .replace(/<nav>.*<\/nav>/,'<nav><a href="./studio.html">Studio</a><button class="active">Appuis 01</button></nav>')
 .replace('V1 · LAB','YANIS / U15')
 .replace('Glisser pour tourner','Glisser pour tourner')
 .replace('</style>',`
 a{color:var(--lime);font-weight:600;text-decoration:none}
 #seek{width:100%;margin:0;accent-color:var(--lime)}
 .readout{color:#d2fc58;font:13px monospace;white-space:pre-line;line-height:1.75}
 .toolbar input{accent-color:var(--lime)}
 .toolbar{padding:10px 12px}
 #modeInfo{pointer-events:none}
 #hud strong{font-size:clamp(16px,2.4vw,27px)}
 aside p{font-size:13px;line-height:1.48;color:#b9c9d6}
 #download{display:block;padding:13px;border:1px solid #536547;border-radius:8px;text-align:center}
 #hud {max-width:70%}
 @media(max-width:760px){.toolbar button,.toolbar select{font-size:12px;padding:7px} #viewport{min-height:44dvh}}
 </style>`)
 write(path('index.html'),html+`
 <div class="toolbar"><input id="seek" type="range" min="0" max="1000" value="0" aria-label="Temps"></div></section>
 <aside><h2>Yanis · morphologie</h2>
 <select id="preset" aria-label="Gabarit"><option>Référence · 170 cm</option><option>Compact · 158 cm</option><option>Élancé · 190 cm</option></select>
 <div id="sliders"></div><p>Duo affiche la référence à gauche et le gabarit choisi à droite. Les proportions sont exprimées en % de la base.</p>
 <div id="skinPanel"><h3>Skinning · poids des os</h3>
 <select id="skinMode" aria-label="Influence des os">
 <option value="">Rendu normal</option><option value="Knee">Genou</option><option value="Thigh">Cuisse</option><option value="Hip">Hanche</option><option value="Ankle">Cheville</option><option value="Deltoid">Épaule</option><option value="Forearm">Avant-bras</option><option value="Lumbar">Lombaires</option><option value="Thoracic">Thorax</option></select>
 <p>Bleu sombre · 0 %　Turquoise · 50 %　Jaune · 100 %<br>Influence de l’os choisi sur les sommets visibles.</p></div>
 <h3>Chaussures · football</h3><select id="zone" aria-label="Zone de contact"></select><div class="readout" id="padHeight"></div><p>Les points orange suivent la surface choisie sur chaque chaussure. La mesure indique leur hauteur au-dessus du terrain.</p>
 <h3>Appuis · gabarit actif</h3><div class="readout" id="values"></div>
 <p>Distance sous les crampons. Le vert indique un appui possible à moins de 5 mm du sol. Le bleu indique le pied levé.</p>
 <h3>Inspection</h3><p id="details"></p>
 <a id="download" href="./Yanis-Runtime.glb?v=app01" download>Exporter le GLB · 9 gestes + 10 tests</a>
 <p>Le fichier contient Yanis de référence, le squelette runtime et les mouvements de validation. Les variations restent dans le labo.</p>
 </aside></main><script src="./init.js"></script><script src="./rig.js?v=app01"></script></body></html>`)
 copyFileSync('humanoid/out/Yanis-Runtime.glb',path('Yanis-Runtime.glb'))
 await build({entryPoints:['humanoid/view.js'],outfile:path('rig.js'),target:'safari16',bundle:true,minify:true,legalComments:'inline'})
}
