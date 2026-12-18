# STP Football Rig V2 · Yanis

Branche feature/stp-football-rig-v2, sauvegarde V1.1 au commit dabab827108078fa9dd553da3c13af067258871a. Aucune modification du jeu de Dot. La V2 reprend le générateur du laboratoire et le même modèle U15 validé. Les gestes restent les dix exercices de diagnostic.

## Inspection

Dans Rig V2, choisir Déroulé du pied, ralentir à × 0,25 et sélectionner Talon puis Avant-pied dans Chaussures. Les points orange suivent chacun un sommet de peau de la chaussure déformée. Les anneaux signalent la proximité du sol sous les crampons. Tourner de 90° pour observer la flexion et la transition entre les appuis. Utiliser Bassin et thorax pour contrôler la rotation du tronc. Duo affiche la référence et un gabarit de comparaison. Le téléchargement contient uniquement Yanis 170 cm équipé, ses 45 os et ses 10 tests.

## Contrat Blender et moteur

Le contrat V1.1 reste valable pour les 43 noms, leurs parents et leurs axes. Deux os de déformation complètent le tronc sans casser la hiérarchie. Lumbar, enfant de Hips, reprend la moitié de la rotation locale de Spine. Thoracic, enfant de Spine, reprend la moitié de celle de Chest. Ils redistribuent le poids du maillot autour des centres de flexion, avec un maximum de 78 % de la contribution locale et un fondu sur 101 mm. Ce sont des correcteurs de surface. Les canaux de commande restent COG, Torso, Look, les clavicules et les membres de la V1.1.

Blender en mètres, pose A, Z haut, avant −Y. GLB Y haut, avant +Z. Conserver les suffixes .L et .R, normalisés L et R par GLTFLoader. Pour créer de nouvelles poses, basculer les propriétés IK_Foot.L et IK_Foot.R de 0 à 1 après alignement des cibles. Heel, Roll, Bank et Orient règlent le déroulé et l’inclinaison. La collection Football • Contact guides est masquée au départ. L’activer dans les collections d’os pour voir les 14 guides. Les positions indicatives en pose de repos sont dans build.py. 78 os de production dont 19 contrôles et 14 guides exclus du GLB. Aucun os supplémentaire pour les doigts ni modification de l’apparence.

Dans le moteur, utiliser bindHumanoid de bridge.js sur les poses de référence du joueur source et de Yanis. Appeler update après la locomotion et avant le rendu. Ne pas doubler les correcteurs sur les clips déjà cuits. Les anciennes pistes doivent utiliser cet adaptateur ou une cuisson équivalente.

Dans boots.js, bootMarkers(meshes) sélectionne les sommets les plus proches des cibles sur la chaussure au repos. Initialiser avant de déplacer le personnage. Le premier tableau correspond à la gauche, le second à la droite. Après mise à jour des matrices monde, point(vecteur) donne la position du repère déformé. Zones disponibles par pied — talon, avant-pied, pointe, intérieur, extérieur, cou-de-pied et semelle. La recherche dépend des pièces STP 24, 25 et 26. Recalibrer si les chaussures changent. Ces mesures n’imposent aucune collision ni commande au moteur physique.

## Comparaison contrôlée avant compensation du laboratoire

| Test sur Yanis | V1.1 | V2 |
|---|---:|---:|
| Minimum des crampons en course | −1,03 mm | +0,29 mm |
| Minimum en accélération et freinage | −3,02 mm | +0,29 mm |
| Minimum en changement de direction | −0,31 mm | +0,29 mm |
| Dérive de cheville sur Micro en phase proche du sol | 0,20 mm | 0,20 mm |
| Profondeur du genou gauche en flexion | 100,7 mm | 100,7 mm |

Le générateur examine désormais les poses interpolées à mi-chemin entre clés et relève les deux clés adjacentes du bassin si nécessaire. Sur Yanis, aucun échantillon de crampon sous le sol à 60 Hz. Sur 158 cm, le déroulé conserve un minimum brut de −2,10 mm, corrigé dans le laboratoire. Ces mesures ne garantissent pas la stabilité sur terrain irrégulier ni à toutes les fréquences. La dérive mesure la cheville et non chaque crampon. Le genou perd encore 2,6 % de profondeur par rapport au repos.

Réimport Blender 4.3.2 validé avec 29 maillages, 34 886 sommets, 60 413 triangles, quatre influences au plus, écart maximal de somme des poids de 1,46 × 10⁻⁷. Tests géométriques sur 158, 170 et 190 cm. Les 14 points restent finis et les 90 poses du modèle source de Dot donnent des matrices finies. Les tests Node ignorent le décodage des textures. Rendu sur appareil, contacts avec ballon, intersections et performance en match restent à vérifier. Le pas de mesure de 60 Hz ne constitue pas un résultat FPS.

## Reproduction depuis performance

~~~sh
npm ci
blender -b assets/STP-Master-Rig-V1.blend --python-exit-code 1 -P humanoid/build.py
blender -b humanoid/out/Yanis-STP-Humanoid-V2.blend --python-exit-code 1 -P humanoid/production.py
blender -b --python-exit-code 1 -P humanoid/check.py
node humanoid/inspect.mjs
node build.mjs --web dist --rig
~~~

Les fichiers de résultats donnent taille en cm, exercice, minimum brut, correction verticale positive maximale, dérive horizontale et avancée du genou en mm. Les deux dernières valeurs concernent la flexion. Les lignes support_mm indiquent la dérive de cheville et local_deg les rotations locales maximales observées. Le dossier web contient la version compilée à servir en HTTPS. Le correctif Git V2.patch s’applique au parent V1.1 avec git apply.
