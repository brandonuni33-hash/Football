# Conduite : laisser rouler entre les touches
Comparer `lab.html?touche=franche&crochet=appui&roulement=libre` avec
`lab.html?touche=franche&crochet=appui&roulement=avant`. Le dosage et la
correction du premier appui restent identiques. Sans le paramètre libre,
aucune modification de comportement.

En conduite continue au sol à inclinaison moyenne, une nouvelle préparation
est ignorée tant que la direction est inchangée et que le ballon roule dans
un couloir de reprise atteignable (projection à court terme de la position
relative avec freinage existant). Une réorientation sort immédiatement de
ce filtre. Aucun déplacement ni effet ajouté au ballon ou aux animations
entre les touches. F1, sprint, contrôle orienté et autres modes ne sont pas
ciblés.

`npm run build && node tests/lab-stride-roll.mjs`: comparaison de 12
diagonales et 48 virages par version. Les résultats mesurent la simulation
Chromium, pas le ressenti ni les FPS sur iPhone.

Résultats au réglage conservateur : 200 → 163 touches sur l'ensemble des
diagonales ; médiane 19 → 14 sur les 8 diagonales à 49–53 % de stick
(environ 6 → 4,4 touches/s). Progression moyenne −4 à −5 % dans ces
diagonales. Aucune perte de possession. Pas de hausse du nombre global de
virages sans redirection dans les 38 pas, mais certaines phases d'appui
répondent moins vite : vérifier sur iPhone avant toute promotion.
