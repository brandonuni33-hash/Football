# STP Humanoid Rig V1.1 · Yanis

## Périmètre et sauvegarde

Branche feature/stp-humanoid-rig-v1-1, parent 31864d22e7ace7d3f49a5b08f3f2c441bda6b0ae. Le fichier assets/STP-Master-Rig-V1.blend reste intact. Le modèle maître U15 V49 équipé de 1,70 m du laboratoire Performance sert de Yanis. Le fichier porte historiquement le nom « STP • Terrain ». Le visage, les textures, le maillot, les UV et les proportions de référence sont conservés. La version web de validation réutilise le Studio, ses commandes et son compilateur. Le bouton Studio ouvre la version de référence du laboratoire, sans remplacer le jeu de Dot.

## Révision football 1.1

Les 37 noms V1 sont conservés. Six os supplémentaires répartissent le mouvement de chaque côté. Hip reprend 60 % de la rotation locale de Thigh, Ankle 50 % de Foot et Deltoid 48 % de UpperArm. Chaque correcteur partage le parent et la base locale de son os moteur. Ces facteurs sont des réglages de déformation, sans effet sur la physique. Une piste ancienne doit passer par un adaptateur ou une cuisson des correcteurs. Ne pas lire deux fois les rotations déjà cuites dans les dix actions.

En mode Pose, utiliser Torso pour distribuer la rotation entre Spine et Chest (38 et 62 %), Look entre Neck et Head (32 et 68 %). Les rotations FK locales restent disponibles pour affiner la pose. Look commande une rotation relative, sans verrouillage d’une cible monde. Utiliser Bank.L et Bank.R autour du Z local pour l’inclinaison latérale de la chaussure en IK, limitée à ±22°. La chaîne Heel → Roll → Bank → IK_Foot → Orient permet de régler successivement talon, avant-pied, inclinaison puis placement. Bank pivote au centre, sans calcul automatique du bord de contact.

Mesure comparative de la profondeur du genou sur la même bande à l’image 31, de 93,3 mm en V1 à 100,7 mm en V1.1 pour 103,4 mm au repos. Sur Yanis, dérive horizontale maximale de la cheville en phase d’appui de 0,20 mm sur Micro et 0,02 mm sur Equilibre, mesurée pendant les 1,5 premières secondes. Le critère de contact est une distance de 5 mm au sol. Les lignes local_deg de results.txt donnent les rotations maximales relatives au repos sur cinq exercices. Les tests de géométrie Node ignorent les textures. La validation des contraintes ne couvre ni les collisions entre vêtements ni la jouabilité en match.

## Standard

Pose de repos A, mètre, Blender Z haut, avant −Y, gauche anatomique +X. Export glTF Y haut, avant +Z. Unités de temps en secondes, échantillonnage à 30 Hz, rotations locales par quaternions. L’axe Y local suit chaque os Blender. Séparer la transformation du personnage dans le monde et le mouvement local de Hips. Ne pas déduire la pose de repos de la première image d’un test.

Les 21 identifiants de déformation initiaux restent présents. Les 16 ajouts de V1 comprennent cinq doigts, un avant-pied, une compensation du genou et une torsion de l’avant-bras par côté. Suffixes .L et .R dans Blender et le GLB brut, L et R après nettoyage par GLTFLoader. Rechercher par nom, sans supposer un ordre des joints.

| Parent | Enfants directs |
|---|---|
| Hips | Spine, Hip et Thigh des deux côtés |
| Spine | Chest |
| Chest | Neck, Shoulder des deux côtés |
| Neck | Head |
| Shoulder | Cap, Deltoid, UpperArm |
| UpperArm | Forearm |
| Forearm | Hand, Twist |
| Hand | Thumb, Index, Middle, Ring, Little |
| Thigh | Shin, Knee |
| Shin | Foot, Ankle |
| Foot | Toe |

Knee reprend la moitié de la rotation locale du tibia autour du genou. Le poids transféré atteint 94,6 % au centre d’une bande de 72 mm de part et d’autre de l’articulation. Twist reprend 55 % de la composante Y locale de la main. Le poids distal est interpolé de 1,09 à 0,95 m sur la pose A. Les affectations des doigts utilisent la proximité des cinq axes et un fondu de 26 mm. Une articulation par doigt permet la fermeture globale. Les phalanges restent solidaires. L’avant-pied se déforme entre 59 et 113 mm devant l’origine de Yanis. Cap est conservé. Les nouveaux poids complètent les zones des épaules, hanches et chevilles.

## Production dans Blender 4.3.2

Ouvrir Yanis-STP-Humanoid-V1.1.blend. Sélectionner l’armature puis passer en mode Pose. Le fichier s’ouvre au repos. Dans l’éditeur d’actions, choisir un test et limiter la lecture à ses clés. L’action historique STP V49 reste archivée dans le .blend. Elle est exclue du GLB. Les dix exercices sont cuits en FK. Pour les retravailler, dupliquer l’action avant édition.

1. Déplacer COG pour décaler le bassin sans déplacer les cibles. Utiliser Hips, Spine, Chest, Shoulder, Neck et Head pour les rotations indépendantes.
2. Sur l’objet armature, animer les propriétés IK_Foot.L, IK_Foot.R, IK_Hand.L et IK_Hand.R de 0 en FK à 1 en IK. Avant le fondu, placer la cible sur l’extrémité courante, aligner Orient sur Foot et placer Pole_Shin ou Pole_Forearm dans le plan de flexion. Pour revenir en FK, relever les transformations visuelles avant de couper l’IK. Le raccord en mouvement est manuel.
3. En IK pied, garder la cible fixe pendant l’appui. Heel pivote au talon, Roll à l’avant-pied. Incliner Heel autour de X monde négatif pour relever la pointe. Revenir à plat puis faire pivoter Roll en X positif et compenser avec Toe pour décoller le talon. Orient définit l’orientation finale. Les cibles sont indépendantes de COG.
4. Les garde-fous locaux sont symétriques et réglables dans STP • Guard. Ils limitent les rotations extrêmes de la tête, du cou, du poignet, de l’avant-pied, du coude et du genou. Ils ne constituent pas une simulation anatomique clinique. Les pôles déterminent le sens de flexion.
5. Pour une nouvelle action hors de cette livraison, travailler sur une copie, cuire visuellement les os de déformation à chaque image, retirer contraintes, pilotes et 19 contrôleurs après cuisson, exporter les actions avec l’axe Y haut et quatre influences puis réimporter. Le générateur ci-dessous reconstruit uniquement les dix tests depuis la sauvegarde. Il ne récupère pas les éditions ultérieures effectuées dans le .blend.

## Intégration Dot

Référence vérifiée sur feature/stp-mobile-feel-v3, ecd08c1. Le fichier web-chapter/public/actors/joueurs.glb est identique à la copie du labo, objet Git d0325f3a3cc5e69d3e3facf6bcdaff2a7dd0a9ab. Aucun accès aux modifications non publiées de F1.

Le squelette source utilise hips, spine, chest, neck et head, puis les préfixes left_ et right_ avec upper_arm, lower_arm, hand, upper_leg, lower_leg et foot. Associer ces six chaînes à UpperArm, Forearm, Hand, Thigh, Shin et Foot. Le module bridge.js prolonge retarget.js. Appeler bindHumanoid(actor, sceneYanis) une fois en pose neutre avec le modèle source en premier enfant de actor.root. Masquer binding.source.visible, conserver sa mise à jour, puis appeler binding.update() après le solveur de Dot, avant le rendu. Les compensations Hip, Knee, Ankle, Deltoid et Twist sont calculées après le transfert. Le squelette source n’anime ni les doigts ni Toe. Les laisser au repos ou fournir une piste dédiée. Ne pas mixer simultanément les tests et la source Dot sur les mêmes os.

Le moteur conserve ses décisions, la physique, le miroir et sa phase de foulée. Les points historiques de game/src/contact-target.ts sont exprimés en mètres dans le repère local de la chaussure source non inversée, avec s = +1 à gauche et −1 à droite.

| Surface | x | y | z |
|---|---:|---:|---:|
| Intérieur | −s × 0,052 | −0,038 | 0,090 |
| Extérieur | s × 0,053 | −0,036 | 0,100 |
| Semelle | 0 | −0,080 | 0,072 |
| Cou-de-pied | 0 | −0,045 | 0,186 |

Transformer ces points par la matrice monde du pied source puis par l’inverse du pied cible au repos avant d’utiliser leurs coordonnées dans un autre repère. Pour Yanis, les pivots de création en Blender sont (s × 0,121, 0,092, 0) au talon et (s × 0,151, −0,087, 0) à l’avant-pied. Le module d’inspection mesure les crampons déformés, indépendamment des collisions ballon. L’adaptateur Dot conserve l’estimation légère de la semelle du labo historique. Elle ne suit pas une flexion indépendante des orteils.

## Morphologie et validation

Dans Rig V1.1, sélectionner un mouvement, Duo et un gabarit. Ralentir, avancer d’une image, tourner par glissement et activer le squelette ou le maillage. Le panneau affiche les distances des crampons au plan du sol et le décalage vertical appliqué. Sans WebGL 2, seule la projection des articulations est accessible. L’export télécharge la référence et les dix tests. Les gabarits de comparaison restent temporaires.

fit.js transforme la géométrie au repos, replace les origines osseuses, recalcule les matrices inverses et adapte les pistes de translation. Les variations de longueur de jambe sont compensées par le tronc et les excursions du bassin. L’âge, la masse et la musculature pourront fournir des proportions à ce module. Le curseur de corpulence est une approximation géométrique commune. Aucune progression RPG ni règle de croissance automatique n’est appliquée.

| Contrôle | Résultat |
|---|---|
| Production | 62 os dont 19 contrôleurs. Quatre chaînes testées à 0, 0,5 et 1 en pose A, résidu inférieur à 0,001 mm |
| Réimport GLB | 43 os, 29 maillages, 34 886 sommets, 60 413 triangles, 10 actions. Erreur maximale de somme des poids 1,36 × 10⁻⁷. Quatre influences au maximum |
| Flexion | Bande de 246 sommets au genou gauche. Largeur 94,1 mm. Profondeur de 103,4 à 100,7 mm en flexion maximale, perte locale de 2,6 % |
| Transfert | 10 tests sur 158, 170 et 190 cm à 60 échantillons/s. Dérive horizontale maximale de la cheville gauche en flexion de 0,67 mm |
| Sol | Pénétration brute maximale des crampons de 3,11 mm en relance. Aucune pénétration au-delà de 0,001 mm après correction dans le module sur ces échantillons |
| Adaptateur | 90 poses de marche, footing et course sur la source historique, matrices finies |
| Interface | Lecture, Duo, changement de gabarit, micro-appuis et pas image vérifiés en projection. Rendu WebGL sur téléphone à confirmer |

Les mouvements Course, Coupe et Frappe proviennent de la piste historique. Relance module sa cadence pour éprouver l’accélération et le freinage sur place. Les six autres exercices sont des poses de diagnostic pilotées dans Blender. Aucun de ces tests ne valide la jouabilité de F1. La compensation verticale du laboratoire conserve les phases aériennes des mouvements dynamiques. Elle ne corrige pas la glisse horizontale d’un joueur en déplacement libre. Les intersections de vêtements, les doigts, le volume des épaules et les torsions extrêmes nécessitent encore une revue artistique. La mesure de profondeur du genou ne mesure pas un volume musculaire complet.

Le budget de 43 os évite les contrôleurs en jeu. Le modèle détaillé et la lecture CPU de tous les crampons sont destinés à l’inspection. Avant de viser 22 joueurs, profiler sur téléphones, prévoir des niveaux de détail et réduire les appels de dessin. Aucun débit d’images mobile n’est certifié.

## Reproduction depuis performance

Utiliser Node 22 ou 24 et Blender 4.3.2. Les sorties générées sont dans humanoid/out. Les fichiers sources et le parent historique suffisent à les régénérer.

~~~sh
npm ci
blender -b assets/STP-Master-Rig-V1.blend --python-exit-code 1 -P humanoid/build.py
blender -b humanoid/out/Yanis-STP-Humanoid-V1.1.blend --python-exit-code 1 -P humanoid/production.py
blender -b --python-exit-code 1 -P humanoid/check.py
node humanoid/inspect.mjs
node build.mjs --web dist --rig
~~~

Servir dist en HTTPS. Dans l’archive, le dossier web est déjà compilé. Les lignes numériques de results.txt donnent hauteur en cm, test, minimum brut du crampon, correction positive maximale, dérive horizontale de la cheville gauche et avancée maximale du genou par rapport à la cheville, en mm. Les deux dernières colonnes sont mesurées uniquement en flexion. Les tests Node travaillent sur les géométries, sans décoder les textures. Les images intégrées sont vérifiées séparément à la réimportation.
