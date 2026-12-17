# STP Master Rig V1

Blender 4.3.2. Le fichier source conserve la géométrie U15, la coiffure, les UV, les vêtements et les matériaux du modèle validé. Taille de référence 1,65 m anatomique et 1,70 m équipé. Unités métriques. A au cadre 1, T au 10. Les repères 13, 85, 157, 229 et 272 identifient course, coupe, conduite, frappe et impact de la piste historique à 30 images/s.

| Chaîne | Hiérarchie de déformation |
|---|---|
| Centre | Hips → Spine → Chest → Neck → Head |
| Bras L et R | Chest → Shoulder → UpperArm → Forearm → Hand |
| Épaules | Cap enfant de Shoulder, compensation locale de l’épaule |
| Jambes | Hips → Thigh → Shin → Foot |

21 os exportés, 8 contrôleurs de production supplémentaires. Suffixes .L et .R dans Blender. Axes locaux Y le long des os. Blender Z haut vers glTF Y haut. Le déplacement horizontal du personnage appartient au jeu. Les os sont nommés, jamais indexés par ordre arbitraire de chargement.

## Animation dans Blender

Sélectionner STP • Terrain, mode Pose. Basculer les propriétés personnalisées IK_Foot.L, IK_Foot.R, IK_Hand.L et IK_Hand.R de 0 (FK) à 1 (IK). Les cibles portent ces noms et les guides commencent par Pole_. Chaînes de deux segments, étirement désactivé, angle du guide calculé sur la pose A, rigidité Y/Z .93/.80, plage X ±2,65 rad. Placer d’abord la cible sur l’extrémité courante pour changer de mode en mouvement. Pas de bouton automatique de correspondance. Les contraintes ne représentent pas toutes les limites physiologiques.

Source conservée séparément de la copie exportée. Pour reproduire la construction, lancer depuis le dossier contenant le modèle validé `blender -b STP-U15-165-170.blend --python-exit-code 1 -P chemin/vers/rig/build.py`. Cette étape part de l’original sans contrôleurs. Le script sauvegarde le rig puis retire uniquement dans la copie en mémoire guides et contraintes et réduit les maillages par pièce. L’export de production de nouveaux gestes IK nécessite une cuisson visuelle des os de déformation sur une copie avant suppression des contrôles.

## Contrôles

Résidu maximal relevé entre cibles et articulations à l’activation en pose A inférieur à 0,000001 m. GLB runtime de 60 413 triangles avec quatre influences au plus. Les 29 maillages déformés et 34 886 sommets réimportés dans Blender ont une erreur maximale de somme des poids de 1,12 × 10⁻⁷. Les poids existants sont hérités de la version approuvée puis interpolés par réduction. L’audit numérique ne garantit ni la qualité de chaque pli ni l’absence de pénétration sous toutes les torsions. Pas de nouveaux os de torsion, de doigts articulés ni de repasse artistique manuelle intégrale. Le rig reste une base à éprouver sur les poses extrêmes.
