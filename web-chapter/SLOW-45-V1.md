# Dribble Lab : conduite lente, deux petits pas, puis virage à 45°

Aperçu uniquement : `lab.html?essai=45&touche=franche&crochet=appui&roulement=deux-appuis`.
Le panneau relance les mêmes commandes avec « Voir A » (roulement libre
précédent) et « Voir B » (touches espacées). Caméra jambes, 50/25 %, avance
image par image et jeu libre réutilisent le laboratoire. « Deux pas » désigne
le scénario d'essai, pas une cadence imposée à l'animation.

Le réglage B diffère uniquement dans la marche au sol. On diffère une
préparation si le ballon roule dans le couloir demandé et restera à portée
après une courte projection. Une réorientation désarme ce filtre. Au contact
vérifié, une poussée linéaire de 0,08 m/s maximum peut s'ajouter sur une touche
droite, dans les limites de portée déjà utilisées. Pas de nouvelle force entre
contacts, pas de déplacement du ballon par ce réglage, ni de retouche du rig.
Aucun réglage par défaut modifié. Pas de changement 1v1.

## Vérification

`npm run build && node tests/lab-slow-45.mjs && node tests/lab-slow-45-visual.mjs`

Chromium, pas de test sur iPhone physique. Sur quatre séquences droites de
2,5 s à 27 % et 32 % de joystick, 34 → 30 touches planifiées. À 32 %,
18 → 15, avec une distance parcourue comparable (5,0 m cumulés par version).
À 27 %, le joueur avance plus loin : ce n'est pas une comparaison à vitesse
effective identique. Aux niveaux 21 %, 37 % et 49 %, les séquences droites
testées sont identiques. Neutralité, toucher fin, sprint et 60 % : mêmes traces
dans les quatre contrôles automatisés.

96 virages par version (six instants, deux côtés, deux pieds forts, quatre
inclinaisons). Aucune perte de possession observée ; première sortie orientée
médiane à 32 % : 7 → 6 pas de simulation (environ 117 → 100 ms). Cinq cas
restent en retrait de plus de quatre pas à 32 %, deux vont jusqu'à 21 pas
(350 ms). Les réglages plus restrictifs ont été écartés. Le mode B reste
candidat : ne pas promouvoir avant appréciation du ressenti sur téléphone.
