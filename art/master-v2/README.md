# Street to Pro · Master Character V2

**Revue artistique du 17 décembre 2026. Décision créative en attente.** Modèle statique de 1,770 m, chaussures comprises, dérivé de [A01](../master-v1/README.md). La planche du joueur de 18–20 ans définit la morphologie de référence. Le personnage de 14 ans du chapitre reste inchangé.

[Atelier public](https://stp-atelier-master-v2.vercel.app/) · [Comparaison du visage](https://stp-atelier-master-v2.vercel.app/?vue=visage&compare=1) · [Blender éditable](Master-V2.blend) · [Export GLB](Master-V2.glb) · [Planche fournie](Reference.webp) · [Illustration de face](Front.webp)

## Revue dans l’atelier

Faire glisser pour tourner, pincer pour zoomer, toucher le cadrage pour le rétablir. **Ortho** neutralise la perspective. Le menu des angles donne accès aux vues de face, de trois quarts, de profil, de dos et en plongée ou contre-plongée. **Comparer** charge A01 à la demande. Déplacer la poignée en bas du trait vertical. Les deux côtés partagent caméra et éclairage. **Visage** puis **Référence** affiche le portrait original et le modèle. **Inspecter** donne les triangles par groupe et par pièce, puis permet d’isoler une matière. Fermer le panneau réaffiche le personnage complet. En comparaison, l’inspection des matières utilise les noms V2. Une matière absente d’A01 apparaît en transparence côté A01.

Les captures suivantes proviennent des deux GLB dans le même rendu Three.js, sous les mêmes lumières. La pose en A de la base est conservée. L’illustration en T sert de repère de conception.

| Front | Profil | Trois quarts | Dos |
|---|---|---|---|
| ![Face](avant.jpg) | ![Profil](corps.jpg) | ![Trois quarts](trois-pied.jpg) | ![Dos](arriere.jpg) |

| A01 | V2 | Point à examiner |
|---|---|---|
| ![Visage A01](a01/face.jpg) | ![Visage V2](face.jpg) | Paupières, implantation des oreilles et mâchoire |
| ![Profil A01](a01/profil.jpg) | ![Profil V2](profil.jpg) | Dégradé et jonction avec le cou |
| ![Cheveux A01](a01/cheveux.jpg) | ![Cheveux V2](cheveux.jpg) | Volume des mèches et brillance |
| ![Défaut sous le menton](a01/menton.jpg) | ![Dessous du menton V2](menton.jpg) | Disparition du point noir et continuité de la peau |

| Portrait | Argile | Triangulation | Équipement |
|---|---|---|---|
| ![Portrait](trois.jpg) | ![Argile](argile.jpg) | ![Triangles](fil.jpg) | ![Crampons](chaussures.jpg) |

## Ce qui a changé

- Les profils de sections d’A01, l’échelle, les doigts, le motif du maillot, les chaussures et la méthode de génération sont conservés. Les épaules ont été rentrées, les axes des manches ajustés et les reliefs musculaires atténués. La réduction des bras s’estompe jusqu’aux poignets. L’aisance du maillot et les plis viennent des volumes du tissu. Le col suit la rangée supérieure du maillot avec un retour. Les pièces peuvent être éditées séparément.
- Les paupières suivent une surface oculaire bombée. L’iris, la pupille, les ombres et deux éclats sont peints sur cette surface. La paupière supérieure recouvre davantage l’iris. La cornée porte aussi un reflet PBR. L’expression reste fixe. Le nez, les pommettes, la mâchoire, le menton et le relief des lèvres ont été repris.
- A01 superposait des pièces d’oreille au crâne. Chaque oreille V2 se raccorde à une ouverture du maillage temporal. Le pavillon et la conque ont une profondeur et un rebord. La tête et le cou partagent une surface fermée.
- Le bouchon inférieur du visage A01 utilisait des coordonnées UV génériques autour de 0,005 et 0,999 dans l’atlas. Le texel sondé en (10, 2045) est noir. Le raccord continu de la mâchoire à la gorge élimine cette face et ses UV. Contrôle en contre-plongée ci-dessus.
- Les volumes pleins d’A01 coûtaient cher et rendaient les mèches uniformes. Une texture seule perdrait le contour. Les cartes seules exposeraient des plans de profil. La solution hybride conserve des boucles effilées opaques, des rubans de fibres à découpe alpha de seuil 0,46 et un dégradé pigmenté sur les tempes. Le gain mesuré concerne les triangles. Le coût des pixels superposés reste à mesurer sur GPU mobile.
- L’atlas a reçu des variations de teint, de petites irrégularités et des détails de maille. L’occlusion locale est enregistrée par sommet. La carte de rugosité module le reflet de la peau dans le matériau Principled. [Atlas.png](Atlas.png) · [Peau.png](Peau.png) · [Fibre.png](Fibre.png) · [Duvet.png](Duvet.png). Les images sont intégrées au Blender et au GLB.

### Silhouette mesurée

[Mesures des sections](sections.json) obtenues en coupant les triangles exportés à la même altitude. La largeur horizontale inclut la pente des bras et le tissu aux épaules, à la poitrine et au mollet. Ces valeurs décrivent la silhouette rendue. Elles ne constituent pas des mensurations corporelles ou une preuve de conformité exacte à une illustration.

| Section | Hauteur du plan en m | A01 en mm | V2 en mm |
|---|---:|---:|---:|
| Épaules | 1,370 | 526,2 | 496,0 |
| Poitrine | 1,280 | 334,2 | 312,3 |
| Cou | 1,490 | 111,2 | 95,0 |
| Bras | 1,210 | 90,9 | 75,9 |
| Avant-bras | 1,135 | 93,6 | 83,3 |
| Cuisse | 0,654 | 127,2 | 117,1 |
| Mollet | 0,407 | 123,2 | 116,9 |

## Coût du personnage seul

Le [relevé détaillé](cost.json) additionne les indices des primitives triangulaires de chaque nœud GLB divisés par trois. La traversée Three.js confirme les deux totaux. Les plans d’ombre de l’atelier, le décor et les autres joueurs sont exclus. Les oreilles et le cou sont comptés dans le visage des deux versions.

| Région | A01 | V2 | Écart |
|---|---:|---:|---:|
| Corps et mains | 33 348 | 24 260 | −9 088 |
| Visage, oreilles et cou | 43 228 | 46 824 | +3 596 |
| Cheveux | 111 262 | 48 462 | −62 800 |
| Tenue et chaussettes | 54 936 | 47 392 | −7 544 |
| Chaussures et accessoires | 24 488 | 23 528 | −960 |
| **Total** | **267 262** | **190 466** | **−76 796** |

La V2 réduit le total de 28,7 %. Le [contrôle de l’export](checks.json) relève 38 maillages, 49 primitives, 20 matériaux, quatre textures, 9 178 864 octets. Les primitives donnent un ordre de grandeur des soumissions par passe. Les appels GPU effectifs dépendent du rendu.

## Contrôles et défauts ouverts

[Analyse A01](baseline.json) · [Analyse V2](diagnosis.json) · [Vérification publique](public-test.json) · [Mesures navigateur](performance.json)

- L’analyse Blender triangule une copie puis recherche les triangles qui se coupent sans sommet partagé. Les 26 et 28 paires dans les bras et mains d’A01 passent à zéro. La tête V2 réunissant cou et oreilles et les deux ensembles bras-main ne présentent ni bord ouvert, ni auto-intersection détectée, ni orientation incohérente entre faces adjacentes. Aucun triangle d’aire quasi nulle n’a été relevé sur les objets visibles.
- Les parties cachées des membres sont limitées dans le modèle habillé. La peau des bras et des jambes ne coupe plus les manches, le short ou le maillot dans cette pose. Les gabarits de torse et de pieds masqués dans Blender restent à reprendre pour des changements libres de vêtements. Le personnage habillé ne forme pas un corps sous-jacent intégral.
- Des recouvrements subsistent entre maillot, short, manches et coutures, aux lacets, dans les sourcils, les cils, les paupières et les mèches. Les cartes, les contours oculaires et des ourlets ont des bords ouverts intentionnels. La détection par paires inclut les pièces volontairement imbriquées. Elle ne démontre ni étanchéité globale ni absence de raccord visible en mouvement.
- La transition à la nuque reste marquée de profil. Le regard et les sourcils restent plus figés que dans l’illustration. Les mèches les plus fines peuvent scintiller à distance. Le mode argile ignore les masques de fibre et montre les supports géométriques. La texture projetée conserve une part de l’éclairage peint. Les UV de certains détails sont partagés. Pas de bouche interne, de globes complets orientables ou de topologie faciale d’expression à ce stade.
- Aucun changement des contrôleurs, de la conduite de balle, des animations, de la narration ou du rendu du chapitre. A01 demeure disponible. Aucun test de déformation, de jeu ou de charge à 22 joueurs dans cette revue statique.

### Essais sur le déploiement

Chromium 141 piloté par Playwright, tactile simulé, densité 1, WebGL logiciel SwiftShader. Chargement, cadrages, commandes de zoom, versions, séparateur, projection orthographique, références, isolation de matériau, détails des triangles, argile, filaire et rotation vérifiés. Aucune exception JavaScript observée. Le contrôle complémentaire du lien de comparaison a vérifié le pincement à deux contacts, le changement d’angle et la concordance SHA-256 des deux GLB publics avec les exports.

| Fenêtre CSS | Canevas | Rappels en rotation | rAF/s | Intervalle p95 |
|---|---|---:|---:|---:|
| [390 × 844](test-390-open.jpg) | 390 × 650 | 43 en 5,10 s | 8,43 | 250 ms |
| [844 × 390](test-844-open.jpg) | 844 × 302 | 52 en 5,08 s | 10,23 | 167 ms |
| 1 280 × 840 | 1 280 × 666 | 41 en 5,05 s | 8,12 | 200 ms |

[Comparaison sur écran étroit](test-390-split.jpg) · [Portrait de référence et modèle](test-390-portrait.jpg)

Cette mesure sur un seul master statique en rotation compte les rappels navigateur pendant cinq secondes. Elle ne mesure ni les images présentées à l’écran, ni la simulation, ni les performances GPU d’un iPhone. Safari sur appareil physique, chauffe, mémoire en comparaison et affichage à 30 ou 60 images/s restent à qualifier.

## Préparation des variantes après accord

Conserver le master éditable sans décimation destructive. Construire un maillage de déformation servant de référence commune aux morphologies de carrière. Préserver les trajets de boucles aux yeux, aux commissures, au cou, aux épaules, aux hanches, aux genoux et aux chevilles. Prévoir des zones de recouvrement sous les tenues. Transférer les détails et les normales du master par projection, puis comparer les silhouettes, le profil et les contacts au sol avec la caméra de jeu. Aucun niveau n’est produit dans cette passe.

| Cible par joueur | Triangles indicatifs | Travail proposé |
|---|---:|---|
| LOD0 | 50 000 | Visage de proximité, grandes boucles et mèches de contour, détails fins cuits |
| LOD1 | 20 000 | Coiffure simplifiée, coutures et lacets dans les textures |
| LOD2 | 8 000 | Silhouette, plis principaux, mains et oreilles simplifiées |
| LOD3 | 2 500 | Profil extérieur et couleurs, matériaux regroupés |

À 22 joueurs, les masters représenteraient 4 190 252 triangles avant le terrain. Un essai avec 2 LOD1, 12 LOD2 et 8 LOD3 représenterait 156 000 triangles. Ce calcul prépare la mesure. À vérifier sur Safari avec des personnages animés, des seuils selon la taille à l’écran, de l’hystérésis, la consommation mémoire et le temps GPU. Le budget 16,7 ou 33,3 ms concerne le jeu entier.

## Reproduire et éditer

Le fichier Blender contient les objets et images empaquetées, répartis en cinq collections. Sauvegarder toute sculpture manuelle dans une copie avant de relancer la génération. Une nouvelle génération réécrit les fichiers V2 dans ce dossier.

Depuis ce dossier, utiliser Blender 4.3.2, Python avec NumPy, SciPy et Pillow, Node 24 et les dépendances verrouillées du chapitre. Les scripts ne nécessitent aucune API de génération.

```sh
(cd ../../web-chapter && npm ci)
sh build.sh
python count.py
python measure.py
blender -t 4 -b Master-V2.blend --python-exit-code 1 -P validate.py
blender -t 4 -b Master-V2.blend --python-exit-code 1 -P geometry.py -- diagnosis.json
blender -t 4 -b ../master-v1/Master-A.blend --python-exit-code 1 -P geometry.py -- baseline.json
sh review.sh
node board.mjs
sh test.sh
URL=https://stp-atelier-master-v2.vercel.app/ node smoke.mjs
node gestures.mjs
```

Pour examiner les exports existants sans les reconstruire, exécuter `sh pack.sh` puis `python -m http.server 8137` et ouvrir le port local 8137. Les scripts de test réécrivent leurs relevés. Le site public sert les deux GLB, les références, le relevé de coût, la licence et le client compilé.

**Provenance.** Base et outils STP A01, illustrations fournies par la direction créative, cartes de cheveux et de peau fabriquées localement. Vérifier les droits de diffusion commerciale des références et du blason avant exploitation. Three.js 0.180.0, GLTFLoader et OrbitControls sous [licence MIT](THREE-LICENSE.txt). Aucun achat de ressources ni service de génération payant. Le rigging et le remplacement en jeu attendent l’accord créatif.
