# Conduite et collisions du Dribble Lab

Le candidat garde le pied fort quand le porteur ralentit et coupe, y compris au-delà du premier cercle. Il ne valide pas de touche intentionnelle avec un pied qui porte encore le poids. Le sprint, les gestes spéciaux et la récupération d'une balle hors de portée restent des contextes différents de la conduite lente. Il n'y a pas de correction de position du ballon pour le garder au pied.

Les capsules de tibia et de cuisse et le volume de la chaussure étaient déjà présents. Leur surveillance inclut maintenant les mouvements rapides et les ballons à hauteur de jambe dans le laboratoire. Une vérification du trajet des colliders, y compris des rotations proches, complète le CCD de Rapier. La jambe visible de Yanis suit un garde-fou complémentaire : sa géométrie n'est pas exactement celle de la capsule physique. Le mode Locomotion sans ballon, les fichiers de rig et la version stable ne sont pas modifiés.

## Vérification

- `npm run build`
- `node --import tsx --test tests/limb-colliders.ts` : CCD, séparation des groupes, gauche/droite, tibia/cuisse/chaussure, cas d'un membre qui se déplacerait d'un côté à l'autre du ballon en un pas.
- `node tests/lab-contact-leg-v2.mjs` : virages et alternances reconstitués à partir du mouvement visible du joystick (pas la trace tactile exacte de l'iPhone).
- `node tests/slow-contact-browser.mjs` et `node tests/lab-iphone-close-turns.mjs` : régressions conduite lente / pivots.
- Le paramètre `contact-v2=avant` rend la comparaison possible dans le même candidat.

Les tests ne priment pas sur le ressenti iPhone. Ils portent sur les volumes testés, pas sur tous les sommets du modèle ni toutes les interactions d'un futur match.
