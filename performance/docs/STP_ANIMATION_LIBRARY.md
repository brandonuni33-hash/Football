# Banque et événements V1

`assets/STP-Animations-V1.glb` contient la piste de contrôle d’origine renommée STP_Original_Review et 20 animations nommées sur le squelette du master. Le studio joue les 19 mouvements historiques du city avec le solveur de pose, auxquels s’ajoute un saut procédural. `rig/bake.mjs` enregistre les poses à 60 Hz en glTF. Les séquences événementielles et les variations de trajectoire ne sont pas comptées comme des clips supplémentaires.

## Index de locomotion

idle, walk, jog, run, sprint, accelerate, dribble, strafeLeft, strafeRight et backpedal. Dans le moteur, le cycle se synchronise sur la distance parcourue. Les cinq premières allures se recouvrent autour de 0,07 / 1,28 / 2,42 / 3,88 / 5,63 m/s. Le déplacement latéral et le recul prennent progressivement du poids selon la vitesse projetée sur les axes du corps. Les changements à 45°, 90°, 135° et 180° résultent du pilotage continu, sans fichier spécifique à chaque angle.

## Gestes techniques

Le référentiel numérique `clips.js` et les extras glTF fournissent les durées nominales en secondes. Les valeurs suivantes sont en millisecondes. La préparation va du départ à l’ouverture du contact. L’accompagnement va de sa fermeture à la reprise. La dernière colonne indique la première interruption suggérée et l’enchaînement. Les durées de jeu dépendent de la physique et des appuis.

| Geste | Segment actif / appui | Contact et point | Reprise → fin | Interruption / suite |
|---|---|---|---|---|
| shoot | fort / opposé | 50–90, cou-de-pied | 230 → 570 | 350, replacement |
| pass | fort / opposé | 50–90, intérieur | 180 → 450 | 270, appel |
| control | côté d’arrivée / opposé | 0–105, chaussure | 150 → 310 | 180, conduite ou passe |
| dribble | alterné / opposé | 170–240, chaussure | 310 → 670 | 260, frappe ou feinte |
| tackle | fort / opposé | 70–155, pointe | 230 → 490 | 390, relance si ballon gagné |
| save | mains / deux pieds | 110–310, parade | 350 → 560 | 480, replacement |
| feint | opposé à la sortie / transfert | 120–210, sol | 260 → 430 | 260, crochet |
| jump | deux / deux | 170–670, phase aérienne nominale | 680 → 880 | 780, course |
| brake | pied en charge | 0–140, sol | 210 → 350 | 240, relance |
| turn | pivot sur appui | 60–170, sol | 200 → 360 | 260, nouvelle direction |
| shield | épaule / opposé | 0–1000, écran | libération à la demande | 0, passe ou sortie |

Les fenêtres affichées servent à inspecter la pose. Le moteur ne verrouille pas toutes les commandes jusqu’aux seuils suggérés. Les actions pass et shoot calent le temps animé de 67 ms sur la préparation calculée. L’impulsion attend le ballon à portée. Le joueur peut armer en première intention. La conduite choisit la surface et le côté en temps réel. Le saut varie avec la détente dérivée et la gravité.

## Variantes réellement accessibles

- Le sélecteur de feinte expose la feinte de corps, le double contact, le tirage, le crochet et le râteau. `game/src/combinations.ts` donne les temps, les surfaces et les vitesses de sortie en m/s. Un tirage commence à la semelle vers 73 ms et ressort à l’extérieur vers 240 ms. L’écart au ballon peut annuler le geste.
- Passe au sol, appuyée ou aérienne. Tir tendu, placé, enroulé ou lobé. Les variantes modifient impulsion, hauteur ou courbure et réutilisent les mouvements de base.
- Les exercices poitrine et cuisse pilotent la réception par la hauteur du ballon. La tête programme une passe haute et un saut. Les corrections de buste et de cuisse sont procédurales.
- Le gardien conserve la logique de parade historique. La défense comprend recul, contact debout et écran corporel.

## Couverture restante

Il manque notamment les animations dédiées aux passements de jambes, roulettes, feintes de passe ou de tir distinctes, centres, talonnades, volées et demi-volées, tacles glissés, chutes et relevés, duels aériens à deux, gestes de communication et prises de balle variées des gardiens. Aucune promesse de couverture exhaustive par le seul changement de vitesse d’un clip.
