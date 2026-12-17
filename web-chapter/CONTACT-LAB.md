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

## Conduite latérale
Test avec `node tests/slalom.mjs` en Chromium tactile. Sept combinaisons d'amplitude et de fréquence, chacune avec six changements de côté. Même séquence sur cf89b61 puis sur cette version. Réponse réussie si la vitesse latérale du ballon en fin de fenêtre dépasse 0,2 m/s dans le sens demandé. Les fenêtres durent entre 18 et 44 pas à 60 Hz. Résultat de 39/42 puis 42/42. La médiane entre l'inversion et la première touche enregistrée dans la fenêtre passe de 150 ms (39 touches mesurables) à 83 ms (42). Maximum observé de 667 puis 267 ms. Ce délai de simulation ne mesure pas la latence tactile réelle.

Le joueur raccourcit le pas d'approche et ajuste la largeur de l'appui selon sa vitesse. La cheville d'appui est ancrée temporairement dans le repère du terrain. Le bassin descend et se déplace latéralement, le buste prépare la sortie et les bras équilibrent le geste. Le contact adoucit la poussée sur les angles marqués. Les captures montrent encore des superpositions de jambes selon la caméra. Le test ne mesure pas le réalisme perçu, le glissement sur toutes les foulées ni les duels.

[Avant](tests/results/slalom-before.json) · [Après](tests/results/slalom-after.json) · [Huit poses en jeu](tests/results/slalom.jpg)

Références visuelles étudiées hors jeu, sans réutilisation des images dans le projet
- https://www.tudn.com/futbol/la-liga/rafa-marquez-presencio-el-gol-maradoniano-de-messi-fotos
- https://scoutedftbl.com/content/images/2025/04/Virgili_Dribli.png
- https://commons.nmu.edu/isbs/vol35/iss1/61/

## Reprises serrées et duel au joystick

Le bouton 1 contre 1 lance un exercice vers la droite. Solo revient à la conduite libre. Replacer recommence. Le défenseur observe les déplacements passés du porteur et du ballon avec huit pas de retard. Il peut s'engager et doit récupérer après son intervention. Une proximité de la chaussure ou du centre du défenseur avec le ballon termine la tentative. Le succès demande de dépasser le défenseur en gardant la balle à portée. Le résultat arrête la scène. Les distances sont approximatives et le défenseur n'apprend pas les habitudes du joueur.

Deux courts extraits de match analysés image par image pour le décalage entre épaules, appui, touche et accélération. Aucun extrait reproduit dans le jeu.
- https://tenor.com/view/messi-body-feint-gif-27340910
- https://tenor.com/view/messi-boateng-champions-league-2015-gif-23547940

La dernière intention du joystick peut relancer une préparation avant la touche. Pendant les inversions successives, la foulée vise la trajectoire de la balle et le contact est amorti. La position du ballon reste déterminée par Rapier.

- node tests/tight.mjs compare 80 séries de six changements en variant angle, cadence et sprint. Écart corps-ballon supérieur à 1 m pendant au moins 12 pas consécutifs (0,2 s) sur 13 séries avant et 0 après. Cela mesure les grands écarts, pas la réussite de chaque commande. [Avant](tests/results/tight-before.json) · [Après](tests/results/tight-after.json).
- node tests/one-v-one.mjs teste une course directe puis le même crochet à onze instants. Trois passages et neuf interceptions, dans ces scénarios uniquement. Ce test ne prédit pas le taux de victoire des joueurs. [Capture](tests/results/duel.png).
- Les 42 changements du slalom initial restent valides. Les mesures de la section précédente concernent la révision précédente.

## Crochet court et feinte au pouce

En conduite sans sprint, orienter le stick latéralement à environ mi-course puis ressortir franchement de l'autre côté. Détection sur axe local, amplitude initiale entre 24 et 58 %, retour opposé au-delà de 58 % entre 50 et 200 ms. L'inclinaison commence dès le premier mouvement, sans période d'attente. La commande maintenue conserve la direction demandée. La feinte n'empêche pas une touche si elle intervient pendant le mouvement. Une temporisation de 420 ms limite uniquement la répétition de la feinte. Le défenseur observe le déplacement visible du torse avec retard. Aucun étourdissement automatique.

À vitesse de course, une forte déviation raccourcit le pas d'approche, fléchit le bassin et limite l'impulsion de sortie. L'élan du sprint conserve plus de longueur. Tester avec node tests/hooks.mjs. Les dix cas couvrent deux côtés et cinq commandes. [Résultats](tests/results/hooks.json) et [poses](tests/results/shoulder.jpg). Les écarts mesurés sont entre les centres horizontaux du corps et du ballon sur les 22 pas suivant le geste initial. Les tests injectent les axes à 60 Hz. Ils ne mesurent ni la facilité au pouce ni les faux positifs en jeu libre.

## Intérieurs et vue Appuis

Cette version remplace la semelle en mouvement sur les anciens pivots lents. La semelle est réservée à Freiner ou à un relâchement prolongé (plus de 130 ms avant préparation). Les changements latéraux conservent brièvement un axe de référence pour identifier le pied opposé à la sortie. Un intérieur rapide ouvre le genou, charge l'autre jambe et accompagne le ballon vers l'intérieur. Les tests de pivot vérifient désormais l'intérieur à la marche et l'extérieur en course, avec un test séparé de la semelle au freinage.

En solo, toucher Vue proche pour passer en Vue appuis puis Vue large. La variante du maillage est réalisée au chargement sur une copie du GLB. Volumes des épaules, cuisses, genoux et mollets ajustés, chaussures orange et semelles sombres. Le squelette est conservé. Le pied et le ballon peuvent encore se masquer ou se chevaucher selon l'angle.

Exécuter node tests/inside.mjs. Six séries de huit changements, avec deux pas au neutre entre chaque commande. Douze semelles avant, zéro après. 36 intérieurs de chaque côté et deux touches du cou-de-pied. Un changement peut comporter plusieurs contacts. Tests sur Chromium émulé.

[Comparaison](tests/results/compare-inside.jpg) · [Vue appuis](tests/results/inside.jpg) · [Avant](tests/results/inside-before.json) · [Après](tests/results/inside-after.json)

## Avant-pied, contrôle des chevauchements et cadence

Générer le modèle dédié du lab avec `python tools/players.py --training` (NumPy et SciPy). Le fichier conduite.glb ajoute deux articulations pondérées par chaussure, avant-pied et pointe. Trois cycles de conduite sont mélangés avec la locomotion (closeCarry, runningCarry, longPush). Le chapitre conserve joueurs.glb. Les volumes de la chaussure corrigent la cible de cheville avant la résolution du genou. Le ballon conserve sa trajectoire libre.

`node tests/clearance.mjs` échantillonne à chaque pas les 906 sommets du maillage sous 11 cm dans la pose de référence, après déformation par le squelette. Sur 1 590 pas répartis entre quatre allures et deux slaloms, dépassement de 5 mm sur 435 pas avant et 0 après. Maximum résiduel 4,78 mm. Le test ne couvre ni les faces entre les sommets ni les positions intermédiaires entre deux pas ni les pieds du défenseur. Rotation maximale de la pointe gauche observée de 0,171 radian.

| Allure | Intervalle moyen entre touches après 1 s | Écart maximal corps-ballon |
|---|---:|---:|
| Marche | 647 ms | 53 cm |
| Trot | 488 ms | 51 cm |
| Course | 564 ms | 59 cm |
| Sprint | 778 ms | 83 cm |

[Avant](tests/results/clearance-before.json) · [Après](tests/results/clearance-after.json)

Les 42 changements de côté ont réussi. Sur les 80 séquences serrées, une série en sprint franchit le seuil de 1 m pendant au moins 0,2 s (pic à 1,13 m). Deux passages réussis sur les 12 scénarios du duel. Ces chiffres concernent cette révision et remplacent les résultats historiques pour ces exercices. Tests Chromium avec écran tactile émulé.

## Duel continu
Cette révision remplace les anciennes fins automatiques du duel. Seul Replacer relance volontairement la situation en cours. Maintenir Protéger (F) à proximité du ballon et orienter le joystick pour placer le corps entre le défenseur et le ballon. Freiner reste prioritaire. La protection ralentit la conduite et laisse le ballon accessible du côté exposé.

Le défenseur observe les mouvements avec retard, presse, revient et conduit après interception. Les deux joueurs disposent d'un court délai après récupération pour limiter les reprises en boucle. Le rendu interpole les poses et le ballon entre deux pas physiques. L'anticrénelage multisample est désactivé sur écran tactile.

Tests Chromium à lancer avec node dans web-chapter
- tests/one-v-one.mjs vérifie 12 trajectoires et la poursuite du jeu.
- tests/continuous.mjs vérifie une perte puis une reprise sans réinitialisation. La poursuite directe au sprint a récupéré à 13,70 s après une perte à 0,72 s.
- tests/lab-mobile.mjs vérifie le multitouch sur le site.
- tests/pacing.mjs échantillonne requestAnimationFrame pendant 5,5 s. SwiftShader, largeur interne 609 px, environ 25 images/s, médiane 33 ms, 95e centile 83 ms. Les pointes persistent. Aucun résultat Safari physique.
