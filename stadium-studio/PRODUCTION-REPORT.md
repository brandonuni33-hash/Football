# Stadium Studio V1 · Rapport de production du 17 décembre 2026

**Statut : démo technique et revue artistique, pas une validation finale.**  
[Démo Vercel](https://stp-stadium-studio.vercel.app/) · [PR #55 (brouillon, non fusionnée)](https://github.com/brandonuni33-hash/Football/pull/55) · [Bibliothèque de sources](REFERENCES.md)

## Périmètre et provenance

- 30 stades étudiés et 3 références fonctionnelles de début de carrière ; 48 URL distinctes dans la bibliothèque. Certaines inclinaisons, distances, mesures et données de chantier restent non vérifiées et ne sont pas inventées.
- 25 environnements rendus par la même chaîne : 1 City original repris, 15 presets rééquipés depuis la PR et 9 nouveaux profils fictifs. Ce ne sont ni 25 modèles uniques sculptés à la main, ni 25 répliques de stades réels. 0 validé définitivement selon le seuil de 85/100.
- 18 paramètres graphiques et structurels hors sélecteur d'environnement et caméra. 12 familles réutilisables : sol, surface de jeu, marquages, cages/filets, clôture, gradins, assises/public, toiture/façade, tunnel, mobilier latéral, projecteurs, paysage/bâti.
- 86 références de branche listées ; audit ciblé sur huit branches pertinentes : chapitre 3D (`1c46dda`), matériaux de terrain (`d0c1f8f`), labo 11v11 (`e8d5045`), world model (`1d64df0`), pont carrière (`66ca980`), labo 2D (`db40f35`), et deux branches voisines d'Astra (`9b553f2`, `adca5a3`) pour isoler nos modifications. Les autres branches n'ont pas fait l'objet d'un audit fichier par fichier.
- Le City vient de `web-chapter/src/city.ts` (historique `9c6d617`, `5a94c84`). Les quatre ressources reprises sont byte-identiques aux originales. La modification des chemins de ressources se limite à l'adaptateur indépendant. Aucun fichier hors de `stadium-studio/` modifié.
- Git initial : `276691d`. Reprise du City et du moteur de démo : `6ec6ed5`. Caméras et secours sans WebGL : `765f4e1`. Les changements de finition et les preuves sont dans les commits suivants de la PR.

## Boucle visuelle

1. **Référence** : build de `276691d` isolé, sans nouvelles ressources. Les façades sans balcons ni arbres et le terrain générique du City ne rappelaient pas la scène jouable.
2. **Itération 1** : remise en service du décor du chapitre ; géométrie mutualisée séparée du jeu : assises, filets, gradins, tunnels, éclairage, pelouse, mobilier et format d'export. Au contrôle, le municipal, l'académie et le régional se distinguaient mal. Le tunnel butait visuellement sur une régie de bord de terrain.
3. **Itération 2** : campus à aire annexe et club-house, municipal avec garde-corps et cadre rural, régional avec opposition de tribunes, tunnel dégagé, coques périphériques et panoramas extérieurs. Le rendu suivant a révélé une caméra extérieure trop proche de la coque et des conflits de profondeur sur la pelouse.
4. **Itération 3** : déport et recadrage des caméras extérieures, fin de l'empilement sol/pelouse, plan proche relevé pour la précision. Sur les navigateurs sans WebGL 2, l'interface montre le City en image au lieu d'un écran vide. Le profil faible est sélectionné au démarrage sur écran étroit ou tactile et les nouveaux rendus se mettent en pause lorsque la caméra est immobile.

Sept corrections suivies : identité du City, différenciation des petits stades, tunnel occulté, bord carré de la scène, caméra dans la coque, profondeur du terrain et absence de secours sans WebGL. Elles ne couvrent pas les défauts restants de chaque stade.

## Revue artistique et seuil 85

Ordre des sept critères : identité architecturale (20), proportions (15), matériaux (15), lumière (15), détail (10), lecture de jeu (10), technique (15). Les premières notes sont **des sous-totaux provisoires sur 85, hors technique** : aucune n'est une note de validation sur 100. La technique sera notée après un test sur téléphone dans un match, pas à partir de la seule cadence du navigateur cloud.

| Environnement revu sous plusieurs angles | A / P / M / E / D / L | Sous-total | Observation |
|---|---:|---:|---|
| City original | 19 / 14 / 13 / 11 / 9 / 8 | 74/85 | Décor, cage, texture bleue et silhouettes de façade repris ; éclairage modifié selon l'heure, quartier seulement partiellement cadré depuis l'aérienne. |
| Municipal | 11 / 11 / 8 / 7 / 6 / 8 | 51/85 | La tribune unilatérale, les rails et le tunnel se lisent ; le paysage reste clairsemé, les arbres et l'ombre demandent une passe. |
| Régional | 12 / 11 / 8 / 7 / 6 / 7 | 51/85 | L'opposition de tribunes fait changer l'échelle ; gradins et toit restent schématiques en gros plan. |
| Munich (étude) | 13 / 10 / 8 / 7 / 6 / 7 | 51/85 | Les trois niveaux et la peau claire se lisent ; l'enveloppe ne remplace pas un bowl continu validé, notamment dans les angles. |

Les autres presets passent d'abord par le contrôle de générabilité et l'inspection aérienne. Sans série multi-angle, référence pertinente et mesures d'usage, ils restent « non notés » : ne pas leur appliquer la note d'un stade voisin.

## Technique : ce qui a été réellement mesuré

Node 24, Vite 6, Three.js r180 ; Blender 4.3.2 s'exécute en CLI et importe `bpy`. Les scènes livrées sont générées avec Three.js, pas modélisées dans Blender. Chromium headless Linux 158 et ANGLE/SwiftShader fournissent la vérification WebGL 2. Vue mobile simulée 390 × 844 avec contrôles tactiles émulés ; aucun test sur un iPhone physique.

- Le **GLB City** valide son en-tête binaire glTF 2.0 et mesure **4 438 592 octets** dans la première passe fonctionnelle. Les ressources source du City totalisent **575 666 octets**. Un export valide n'établit pas à lui seul l'équivalence dans l'importeur du jeu.
- Mesure par preset : compteurs de rendu Three.js, délai génération + première image, médiane et p95 des intervalles `requestAnimationFrame` stabilisés. L'intervalle mesure le rythme de rappels du navigateur, pas des FPS garantis ni le temps GPU. Le chargement initial réseau et le temps de téléchargement total n'ont pas été mesurés sur téléphone.
- LOD de densité, plafond de DPR, instanciation, matériaux groupés et exporteur chargé à la demande. Le culling utilise les volumes de groupes instanciés ; occlusion fine, foule animée et streaming par secteurs non livrés. Le profil faible limite les nouveaux rendus à environ 30 i/s lorsque la caméra bouge ; ce plafond ne garantit pas que le terminal tienne 30 i/s. Les objectifs 60/30 FPS restent des objectifs.
- Collisions : contrat JSON pour limites, surface, cages et points d'apparition. Les collisions fines, scripts de match et imports glTF dans le jeu ne sont pas validés. Les études nommées ne sont pas des assets autorisés pour la commercialisation.

- Inventaire de géométrie reproductible : [24 presets × 3 profils](qa/geometry-budget.json), calculés directement sur les maillages Three.js, indépendamment du culling caméra. Le City original est un asset distinct. Points de repère :

| Environnement | Faible | Moyen | Élevé |
|---|---:|---:|---:|
| Municipal | 11 774 | 13 622 | 24 566 |
| Munich (étude) | 165 222 | 281 262 | voir inventaire |
| Wembley (étude) | 194 262 | 334 518 | 995 502 |
| Camp Nou (étude) | voir inventaire | 334 326 | 1 034 190 |

Le profil élevé est réservé pour l'instant à l'inspection, non à un usage mobile recommandé. Le City, lui, donne **19 098 triangles et 8 appels** pour l'aérienne dans l'ordinateur de test. L'export GLB City et les contrats de dimensions/cages ont été testés sur les deux fenêtres simulées. Les poids d'export des autres familles sont non mesurés.

## Preuves conservées

- 124 captures archivées (prototype et itérations, y compris les défauts) ; galerie jointe au bilan. Les vues de la galerie proviennent de plusieurs étapes identifiées et ne prétendent pas toutes être des captures du même build.
- 25 tests Node réussis sur 25. Banc de référence : 29 contrôles réussis sur 29, 45 PNG. Vérification fonctionnelle ciblée du build à rendu sur demande : [23 contrôles réussis sur 23](qa/functional-report.json) en fenêtres 1080 × 720 et 390 × 844. Contrôles : WebGL 2, sélection, limites paramétrables, JSON/PNG/GLB, conservation de variante, captures comparées, météo, LOD et ergonomie de fenêtre.
- La passe longue multi-angle a subi des délais de lecture du canvas avec SwiftShader ; elle n'est pas notée comme réussie dans son intégralité. Il n'y a pas de validation multi-angle pour tous les presets.
- URL publique Vercel : page, bundle et ressources vérifiés sans connexion. Le navigateur cloud interactif utilisé pour l'inspection publique ne fournissait pas de contexte WebGL 2 ; le secours affichait correctement le City. La démo interactive a été vérifiée sur le build de production local sous Chromium/SwiftShader.

## Suite nécessaire avant un usage en jeu

Je prioriserais **Les Bleuets → municipal → régional**, pas les grandes enceintes. Vérifier un match ou entraînement complet sur iPhone et Android, profiler le temps GPU, la mémoire et le chargement à froid, puis valider les collisions dans le moteur. Artistiquement : densifier le premier plan, travailler matériaux/ombres et continuité des tribunes, revoir les silhouettes de nuit, et ne retenir une variante qu'après revue sur les sept critères. Les plus grands modèles demandent des LOD spatiaux, un découpage par secteur et une validation d'import GLB avant intégration.



## Relevés par environnement dans le build déployé

Chromium headless Linux + SwiftShader ; fenêtre 1080 × 720, canvas relevé en JSON. Desktop, profil moyen, caméra aérienne, stade vide, heure de jour. La ligne City mesure le décor original. Le délai (ms) couvre la reconstruction + premier appel de rendu, avec plusieurs tâches logicielles concurrentes : ce n'est pas le chargement réseau d'un iPhone. Les compteurs sont des triangles soumis dans le rendu et des appels, pas des pixels rendus. La cadence rAF brute est conservée dans le rapport JSON, mais **ne donne pas de FPS en mouvement** lorsque le rendu est sur demande.

| Environnement | Triangles dans la vue | Appels | Génération + rendu (ms) |
|---|---:|---:|---:|
| City original · Les Bleuets | 19 098 | 8 | 76 |
| Terrain municipal | 13 622 | 12 | 230 |
| Centre de formation | 17 570 | 13 | 127 |
| Stade régional | 52 566 | 13 | 279 |
| Stade compact | 113 118 | 13 | 4 713 |
| Allianz Arena — étude | 281 262 | 14 | 4 678 |
| San Siro — étude | 283 286 | 13 | 3 090 |
| Camp Nou — étude historique | 334 326 | 13 | 5 527 |
| Wembley — étude | 334 518 | 13 | 5 943 |
| Dortmund — étude | 296 022 | 13 | 6 049 |
| Bernabéu — étude | 324 846 | 13 | 6 821 |
| Vélodrome — étude | 255 366 | 13 | 6 259 |
| Parc des Princes — étude | 209 622 | 13 | 5 938 |
| Stade de Bordeaux — étude | 192 902 | 13 | 8 623 |
| Estádio da Luz — étude | 251 910 | 13 | 6 743 |
| La Bombonera — étude | 269 238 | 13 | 4 872 |
| Rue des Forges | 9 910 | 12 | 4 554 |
| Le Stabilisé des Pins | 12 906 | 11 | 486 |
| Terrain des Docks | 15 142 | 12 | 4 567 |
| Complexe des Rives | 10 766 | 12 | 4 233 |
| Stade des Fonderies | 33 606 | 13 | 2 839 |
| Stade du Canal | 88 110 | 13 | 3 456 |
| Parc des Falaises | 222 150 | 13 | 3 811 |
| Arène des Brumes | 236 742 | 13 | 352 |
| Arena Horizon | 332 142 | 13 | 4 242 |

Couverture constatée au relevé : 25/25 en desktop. Les autres contrôles sont mesurés dans la passe fonctionnelle ciblée. [Rapport JSON](qa/frame-report.json). Les délais sous SwiftShader varient fortement selon la complexité et la charge ; ils servent à repérer les scènes à profiler, pas à prédire les performances mobiles.

## Journal

Session du 17 décembre 2026, environ 15 minutes (20 h 22–20 h 37 UTC).
Clonage et audit ciblé ; installation/reconstruction du build témoin ;
sorties multi-angle ; réintégration de la scène historique ;
révisions du site, de la caméra et de la profondeur ; rendu à la demande ;
mesures de production et rapport. Déploiement courant : commit
`ed4ebfb5633b0d082117e86c377df74590d9b171`. Son bundle
`index-OlAc0ePo.js` a été téléchargé depuis l'URL publique ; son
SHA-256 est égal à celui du build de test
`524c0fd7330adb94d51ec85e74a0afdc9ce5fe96f4a7b1693d817ee6bfbc6e03`.
La [passe statique antérieure](qa/frame-counts-rc.json) reste disponible
à titre de comparaison ; elle précède les corrections du sol.
