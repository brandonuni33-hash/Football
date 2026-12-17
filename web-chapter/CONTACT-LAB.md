# STP — laboratoire indépendant de conduite
Version expérimentale. Le chapitre et le match V3.1 restent inchangés en production. Ce laboratoire utilise le city, le personnage, le joystick analogique et le rig existants. URL : https://street-to-pro-dribble-lab.vercel.app/

## Jouer
- Joystick à gauche : doser la conduite et la direction.
- Maintenir Sprint : accélérer ; maintenir Freiner : chercher un arrêt de la semelle à portée.
- Ordinateur : ZQSD (positions physiques), WASD ou flèches ; Maj sprint, C frein.
- Pied fort : choisir le pied privilégié pour la conduite ; Vue proche/large ; 0,5× : observer le contact.
- Replacer : remettre le joueur et le ballon au point de départ.

## Architecture
`lab.html` / `src/dribble-lab.ts` : scène dédiée, locomotion et Rapier à 60 pas/s. Le corps est aidé légèrement pendant la préparation de la prochaine touche, mais le ballon n'est jamais repositionné en cours de jeu. Un seul impulse par contact vérifié par la pose finale du squelette. Les quatre surfaces de la chaussure sont paramétrées en coordonnées locales dans `contact-target.ts`. Un contact exige une erreur au rayon <= 1,3 cm et un alignement > 0,86. Le pied fort enchaîne les touches, le pied faible intervient selon le côté et l’angle de sortie ; l'IK et la phase de foulée réagissent au contact. La physique de roulement et les rebonds restent indépendants entre deux touches. Pas de nouvel asset.

## Vérification reproductible
`npm run build` — OK. `node tests/dribble-lab.mjs` — OK, test Chromium dans une fenêtre tactile 844 × 390, moteur WebGL SwiftShader. Scénarios de marche, trot, course, sprint, changement d'appui intérieur / extérieur et arrêt semelle. Résultats bruts : [contact-lab.json](tests/results/contact-lab.json). [Capture réelle](tests/results/contact-lab.png).

| Allure | Durée | Touches | Écart maximal corps-ballon |
|---|---:|---:|---:|
| Marche | 5 s | 8 | 0,54 m |
| Trot | 5 s | 10 | 0,52 m |
| Course | 4 s | 8 | 0,58 m |
| Sprint | 3,6 s | 7 | 0,71 m |

Les assertions vérifient les deux pieds, le contact spatial, l'existence des phases libres, la variation d'écart avec l'allure et les quatre surfaces. Toutes réussies. Le test `TEST_PROXY=1 node tests/lab-mobile.mjs` a été exécuté sur le déploiement public : les commandes simultanées joystick et sprint, pied de départ, caméra, ralenti et reset ont répondu en 844 × 390 et 390 × 844 ; aucune erreur JS. Les tests historiques `node --import tsx tests/feet.ts` et `node --import tsx tests/feel.ts` ont également été exécutés.

## Demi-tours et appuis
Sur 12 inversions à 180° déclenchées à quatre instants différents, les quatre marches ont produit un retour semelle. Les huit inversions au trot ou en course ont produit un crochet extérieur. Dans chaque cas le ballon repart dans le sens demandé et une touche suit le pivot. Le choix dépend de la vitesse à l’entrée et du côté demandé. La jambe opposée prend appui et le bassin descend. Les quatre essais supplémentaires au sprint ont produit un extérieur, avec un écart maximal de 77 cm arrondi au supérieur.

En course en ligne droite, sur quatre intervalles complets entre touches après accélération, la distance corps-ballon a varié de 17 à 20 cm par intervalle. Vitesse minimale observée sur ces cycles de 2,43 m/s. Le contact s'affiche désormais avant le déplacement physique consécutif. Le joueur rattrape le ballon qui ralentit et la poussée suivante se décale selon la position latérale du ballon sur le pied fort. Le suivi caméra atténue moins les variations de distance.

## Limites / prochaine décision
- Les contacts sont des points de proxy sur les chaussures ; pas une collision continue sur la géométrie complète du pied. Le contrôle visuel confirme l'approche mais ne certifie pas la qualité de toutes les poses.
- La direction est assistée dans le choix d'une touche ; la cadence n'est pas encore un système de motion matching et les changements extrêmes peuvent perdre le ballon.
- Les pieds peuvent encore glisser, surtout lorsque l'appui doit être replannifié. Le choix du pied fort est pour l'instant un pied initial, pas une différence de compétence.
- Ralentissement physique du roulement explicitement réglé, pas modèle de friction anatomique complet. Pas encore de réception aérienne, de tacle, de passe ou d'IA dans le lab.
- Les validations de navigateur sont émulations Chromium, pas un iPhone physique ni une mesure des 60 FPS. Le ressenti au pouce doit être validé avant toute intégration dans le match.
- La livraison statique Vercel utilise `npm run build`, puis copie `dist/lab.html` vers `dist/index.html` pour ce projet distinct uniquement. Le code historique conserve sa propre entrée.
