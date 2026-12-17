# Jeu sur le terrain

Références disponibles dans le [chapitre](../../web-chapter/README.md), les [commandes](../../web-chapter/COMMANDES.md), la [simulation](../../web-chapter/SIMULATION.md), le [laboratoire](../../web-chapter/CONTACT-LAB.md) et le [North Star](https://github.com/brandonuni33-hash/STP-Football-Lab-clean/blob/main/docs/GAMEPLAY_NORTH_STAR.md).

**Invariants du city** — un avatar humain, Kemi et Rudhi autonomes, trois joueurs de champ et un gardien par équipe. Trois buts ou 180 secondes. Préserver joystick, glissements directionnels, protection, appel et défense. Évaluer les appuis, le choix du pied et la première touche sous pression. Le partage assistance et liberté décrit une sensation recherchée.

## Cartographie de web-chapter/src
- sim.ts assemble lab/matchState.js, actions.js, movement.js, possession.js, playerCollisions.js, goalkeepers.js et ai.js. teamBrain.js organise les rôles et utilityAI.js aide aux choix. Vérifier occupation des couloirs et nombre de récupérateurs après changement de possession.
- physics.ts convertit les coordonnées historiques avec X = (x − 500) × 16/466 et Z = (y − 270) × 16/466. Pas de 1/60 s, rayon du ballon de 0,115 m. Rapier simule le ballon. Le contact entre joueurs est d'abord résolu dans la logique historique. Éviter une seconde réponse physique.
- boot.ts décrit la conduite du match en unités historiques. dribble-lab.ts, duel.ts, shoulder.ts et contact-target.ts pilotent le duel continu avec pose et surfaces. Protéger se maintient avec F ou au pouce. Un test du laboratoire ne qualifie pas le même geste dans le chapitre.

## Prochaine comparaison proposée
Journaliser pour les deux entrées vitesse, pied, surface, distance, instant de contact, impulsion et possession. Rejouer marche, course, sprint, crochets intérieur et extérieur, demi-tour, protection dos au défenseur et ballon exposé. Comparer vidéo et mesures sur la même durée. Contrôler les unités avant de partager un calcul. Conserver les deux chemins jusqu'à validation des sensations par le directeur créatif.
