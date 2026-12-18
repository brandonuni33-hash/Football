# STP • Yanis / Locomotion 06

Dans Blender 4.3, ouvrir Scripting, choisir stp_standard.py et cliquer sur Exécuter. Dans la vue 3D, N → STP. Sélectionner un clip LOC • puis Espace. Revenir à 1× avant de sauvegarder. La V6 ouvre le départ explosif. Le montage compare les angles de 19 gestes, à 30 i/s avec reprises à demi-vitesse. Les trois vues sont des rendus de contrôle simplifiés.

## Contenu

- 12 boucles. Attente, marche, trot, course, sprint, avant gauche/droit, latéral gauche/droit, repli gauche/droit et recul. Les huit axes correspondent à la course avant et aux sept déplacements orientés. Les diagonales et les pas latéraux sont des ajustements courts en posture basse.
- 11 raccords. Trois départs, marche ↔ trot ↔ course, accélération vers le sprint, freinage du sprint, arrêt course et arrêt marche.
- 8 virages avec entrée et sortie au trot. Gauche et droite à 45°, 90°, 135° et 180°. Ce sont des trajectoires en plusieurs appuis. Les pivots courts et la feinte droite-gauche de la V5 restent disponibles.
- 24 actions V5 conservées. Les 55 fiches figurent dans STP • Clips.json. Les repères de pas et les raccords prévus sont dans STP • Locomotion.json. Les contacts mesurés priment sur les repères de phase.

## Pour Dot

Le bassin porte la translation et la rotation. Blender est en mètres, Z vers le haut et −Y vers l'avant. Soit extraire le déplacement et laisser le moteur le piloter, soit cumuler la transformation du clip. Ne pas additionner les deux. Aligner le bassin et le cap à chaque raccord, conserver le pied chargé et ne pas rejouer le dernier échantillon de boucle.

Vitesses d’auteur calculées sur un cycle complet. Marche 0,99 m/s, trot 1,63 m/s, course 2,82 m/s et sprint 5,14 m/s. Ce sont des paramètres d’animation pour Yanis. Ils ne modifient aucune statistique.

Séquence conseillée pour la revue. Attente → Départ progressif → Course → Accélération → Sprint → Freinage → Attente. Tester séparément Trot → Coupe 90 D → Trot. Ne pas verrouiller les commandes pendant ces gestes.

## Contrôles et limites

Les signatures des 24 gestes antérieurs ont été comparées à la V5. Sur les 31 nouveaux gestes, les crampons restent au-dessus du sol et les chevilles ne se croisent pas sur l’axe du bassin aux demi-images contrôlées. Écart maximal de pose aux raccords prévus de 1,3 mm après alignement du bassin, sur les têtes des os de déformation. Cela ne vérifie pas les vitesses de raccord. Déplacement maximal de 1,59 mm entre images consécutives pour les sommets restant dans la zone de contact de 3 mm.

Le genou du sprint dépasse le seuil de revue de 30° par image pendant le retour aérien. Revoir aussi la compression au départ de la marche. Les virages ne couvrent pas encore chaque vitesse d’entrée. Pas de validation sur téléphone, de moteur de fusion 360° ni de modification du jeu ou du ballon. La revue artistique reste ouverte.

Les mouvements sont procéduraux. Les références Davies (youtube.com/watch?v=TfpH2MPpZIU), Elanga (youtube.com/watch?v=L-OpqH-YXsY) et les exercices de changements de direction de Bale ont été repérés mais les vidéos n’ont pas pu être analysées image par image. Aucun média externe intégré. Repère de recherche sur les appuis du demi-tour en football, Thomas et al., PMID 33115317. Aucune valeur de vitesse adulte transférée au personnage.
