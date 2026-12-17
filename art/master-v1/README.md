# Street to Pro · Master Character V1
**Étape A.01 · 17 décembre 2026 · Revue artistique ouverte**

[Manipuler le modèle dans le Character Lab](https://stp-atelier-master-a01.vercel.app/) · [Source Blender](Master-A.blend) · [GLB](Master-A.glb) · [Atlas](Atlas.png) · [Mesures](checks.json)

| Silhouette | Portrait | Trois quarts |
|---|---|---|
| ![Plan pied](avant.jpg) | ![Portrait](face.jpg) | ![Trois quarts](trois.jpg) |

| Profil | Dos | Argile |
|---|---|---|
| ![Profil](profil.jpg) | ![Dos](arriere.jpg) | ![Argile](argile.jpg) |

Les images viennent du GLB chargé par Three.js. Le mode Tenue affiche les matériaux, Argile neutralise les textures, Maillage montre les triangles exportés. Tourner au doigt, pincer pour zoomer et choisir un détail. Le bouton 360° bascule la rotation et le compteur de cadence. La vidéo de présentation A.01 est une rotation de caméra calculée image par image pendant 18 secondes, 864 × 1080, 24 images/s. Elle ne sert pas à mesurer la fluidité. Voir SHA256SUMS pour les empreintes des fichiers, dont les deux livrables de revue séparés.

## Choix et points ouverts

- Gabarit de 1,770 m chaussures comprises, rapporté à la planche 18–20 ans. Pose A inspirée de la première vue, tenue noire à double passepoil, cheveux noirs bouclés, chaussures à crampons. Le personnage du début de carrière a 14 ans. Aucune conversion automatique entre âges.
- Les sept références fournies ont guidé le dessin. Les tracés et profils de volume ont été définis manuellement dans sculpt.py. Les coordonnées de la vue frontale 1024 × 1536 sont converties en mètres. L'arrière et les profondeurs sont interprétés à partir de la planche multi-vues. Aucune capture volumétrique.
- Cages par sections, plis de tension, arcades, paupières, nez, lèvres, oreilles, mèches et lacets. Les poignets et les cinq doigts sont reliés sur chaque bras par un maillage soudé. Les mains, les yeux et les cheveux restent à juger à courte distance. Le haut de la nuque, les oreilles et les boucles méritent une seconde passe. Une différence de couleur au poignet reste visible.
- Une partie des couleurs du visage, des bras, des jambes et du kit provient de la projection de la référence de face sur les chartes UV. Éclairage et ombres de l'illustration restent partiellement imprimés. L'iris est peint sur une surface bombée, le regard est fixe. La bouche ne s'ouvre pas. Les boucles faciales d'expression et le volume interne de la bouche seront à préparer si cette identité est retenue.
- Les vêtements et les équipements sont des objets distincts. Le tronc et les pieds internes masqués dans Blender sont des gabarits de travail. Le modèle habillé ne constitue pas encore un corps continu prêt à changer de tenue. Plusieurs bordures de vêtement, la calotte et les surfaces oculaires sont ouvertes. Ne pas utiliser ces surfaces comme volumes de collision.
- Atlas couleur 2048 × 2048. Matériaux Principled avec rugosité par matière et occlusion locale calculée par lancer de rayons, enregistrée par sommet. Les détails unis et certains bouchons partagent des UV. Pas de normal map dérivée d'une sculpture, d'atlas complet sans recouvrement, ni de retopologie de production approuvée. Le GLB embarque sa texture. Le module Draco de Blender était indisponible. Export standard sans compression Draco.

## Audit d'intégration

Le chapitre actuel charge joueurs.glb (17 os, 19 clips), le duel conduite.glb (21 os, 22 clips). Les sept maillages de chaque fichier totalisent 41 876 triangles avant sélection de variantes. Les deux utilisent une matière. actors.ts mémorise une bibliothèque unique et clone les acteurs. motion.ts mélange des cycles selon vitesse et intentions. legs.ts corrige les appuis par IK et décrit le pied par plusieurs volumes. dribble-lab.ts lit les transformations du squelette. Modifier la taille, les noms ou l'origine d'un os peut déplacer le ballon.

Conserver le contrôleur, les commandes, les fenêtres de contact et les deux fichiers originaux pendant l'étude. Tester les conventions Blender Z haut, glTF Y haut et avant local +Z, unités en mètres. À l'étape B, relever bassin, chevilles, avant-pieds, hauteur de semelle et longueur du membre. Comparer les clips existants avec un retargeting de contrôle. Le futur canal de déplacement de racine devra rester extractible, le contrôleur conservant l'autorité en jeu. Aucune modification du jeu pour cette revue.

## Reproduction dans une copie de travail

Depuis art/master-v1, avec Python 3.12, NumPy 2.3.5, SciPy 1.17.0, Pillow 13, Blender 4.3.2 et les dépendances npm de web-chapter installées. Lancer les scripts dans une copie, car ils écrivent les exports du même nom. Le fichier intermédiaire surfaces.bin est un pickle de production local. Le générer soi-même et ne jamais importer un pickle tiers.

```sh
sh build.sh
blender -t 5 -b Master-A.blend --python-exit-code 1 -P validate.py
sh review.sh
node board.mjs
sh film.sh
node mobile.mjs
```

build.sh reconstruit les surfaces puis Blender applique les matériaux, soude les mains, calcule l'occlusion et exporte. Sans Front.webp le script réutilise Atlas.png. Vérification effectuée sur les surfaces avant import Blender, strictement identiques avec l'atlas enregistré. Pour repeindre, placer la vue d'origine nommée Front.webp à côté du script, empreinte SHA-256 c2db693d7cd27e34b21a0aac72c5282b00d9df91f85a134ea580dc81da994aaa. Pour les modifications manuelles, travailler directement dans une copie de Master-A.blend. Les scripts ne réimportent pas ces modifications.

review.sh lance une instance locale temporaire sur 8137 pour les vues de contrôle. film.sh utilise FFmpeg. Pour inspecter manuellement, exécuter sh pack.sh puis python -m http.server 8137 --bind 127.0.0.1. mobile.mjs vise le déploiement distinct par défaut. La variable URL permet de viser une instance locale. Seuls index.html, viewer.js, THREE-LICENSE.txt et Master-A.glb sont publiés sur Vercel.

## Mesures et portée

[Contrôle du fichier servi](public-test.json) · [Mesure isolée locale](performance.json) · [Portrait](mobile-390.jpg) · [Paysage](mobile-844.jpg)

Blender a rouvert le fichier et vérifié la taille, les valeurs finies, les bords des bras, le conteneur GLB, la présence de normales, UV et images embarquées. Les listes de bords ouverts incluent les ourlets. 136 257 sommets visibles dans Blender, 267 262 triangles dans Three.js, 39 maillages, 51 primitives et 20 matériaux exportés. Fichier de 10 082 116 octets. L'atlas RGBA8 décompressé coûterait environ 16 Mio hors mipmaps.

Chromium tactile émulé, SwiftShader, DPR 1. Huit boutons testés dans les deux orientations, réponse HTTP 200 et zéro erreur JavaScript capturée. Moyennes locales sur une rotation de cinq secondes après 1,4 seconde de chauffe, une instance statique, sans skinning.

| Surface | Rappels rAF/s | Intervalle p95 | Maximum |
|---|---:|---:|---:|
| 390 × 844 | 8,77 | 183,3 ms | 233,4 ms |
| 844 × 390 | 9,77 | 166,8 ms | 183,3 ms |

La première série sur le site a donné 8,37 et 6,06 rappels/s. Son second passage a pu coïncider avec la préparation vidéo. La seconde série locale est isolée. Aucun chiffre sur le GPU d'un appareil physique. Ne pas assimiler rAF à la cadence de présentation effective ni à la cadence de simulation. Une multiplication brute par 22 donnerait 5 879 764 triangles hors décor. Cette extrapolation ne vaut pas essai de charge.

## Budgets à évaluer en D

Hypothèses par instance visible, non produites ni mesurées. Partager atlas et squelettes compatibles, conserver quatre influences au plus par sommet après contrôle de déformation. Le nombre d'os représente une cible de déformation exportée. La physique reste indépendante du rafraîchissement des poses.

Niveau | Triangles max | Textures | Matières max | Os max | Cible pose
---|---:|---|---:|---:|---
LOD0 portrait | 90 000 | 2K | 6 | 85 | 60 Hz
LOD1 rapproché | 26 000 | 1K | 3 | 65 | 60 Hz
LOD2 collectif | 9 000 | 512 | 2 | 35 | 30 Hz interpolés
LOD3 lointain | 3 000 | 256 | 1 | 21 | 15 Hz interpolés

À valider avec 22 acteurs animés, changements de niveau sans sauts, latence, chauffe et mémoire sur Safari. Le budget 60 ou 30 images/s concerne le jeu entier.

## Provenance et droits

Construction locale spécifique à STP, à partir des illustrations remises par la direction créative. Aucun modèle, animation, police embarquée ou texture de catalogue tiers. Vérifier avant exploitation commerciale les droits sur les images et le blason repris du maillot. Le motif des chaussures est un dessin de deux bandes. Aucun service payant supplémentaire. Three.js 0.180.0 et ses extensions GLTFLoader et OrbitControls sont diffusés avec la [licence MIT](THREE-LICENSE.txt). Blender, les modules Python, Playwright et FFmpeg servent à la fabrication et aux contrôles. Aucun de leurs exécutables n'est incorporé au GLB.

**Point d'arrêt demandé** — la validation attendue porte sur la ressemblance du visage, les proportions, les cheveux et le kit. Le squelette, les tests de déformation, les animations, les contacts de jeu et les quatre LOD restent aux étapes B, C et D.
