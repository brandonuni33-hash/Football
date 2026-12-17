# Street to Pro · Master Character V2.1

Revue artistique du 17 décembre 2026, en attente de décision. [Tourner autour du modèle](https://stp-atelier-master-v21.vercel.app/) · [Profil V2 et V2.1](https://stp-atelier-master-v21.vercel.app/?vue=visage&compare=1&profil) · [Face A01 et V2.1](https://stp-atelier-master-v21.vercel.app/?vue=visage&compare=1&a01)

[Source Blender](Master-V21.blend) · [GLB](Master-V21.glb) · [Textures](Atlas.png) · [Rugosité](Peau.png) · [Mesures](cost.json)

Le bouton Comparer partage l’écran entre la base et la révision. Tirer la poignée pour déplacer la séparation. Utiliser Visage puis 360° en surveillant l’angle de la mâchoire, le bord postérieur de l’oreille et la base du crâne. Argile neutralise le teint. Main et Buste cadrent les deux autres zones retouchées.

| Face | Trois quarts | Profil |
|---|---|---|
| ![Face](face.jpg) | ![Trois quarts](trois.jpg) | ![Profil](profil.jpg) |

| Nuque | Argile | Oreille |
|---|---|---|
| ![Nuque](nuque.jpg) | ![Surface](argile.jpg) | ![Oreille](oreille.jpg) |

| Épaules | Main | Dos |
|---|---|---|
| ![Buste](torse.jpg) | ![Main](main2.jpg) | ![Dos](arriere.jpg) |

## Corrections et limites

- La soudure V2 était continue topologiquement. Les variations de pente entre le crâne et la gorge ainsi que le lissage limité à des zones à bord abrupt produisaient encore des bandes visibles. Une courbe de profil commune guide désormais la nuque. La diffusion sur les sommets diminue progressivement en quittant le bord de la mâchoire. La contre-plongée reste visible [ici](menton.jpg).
- Le relief central du visage reprend les fonctions de sculpture A01 sur la tête V2. Les arcades, pommettes, lèvres, le nez et le contraste du teint sont plus marqués. Le regard reste fixe. Le passage de la joue à la mandibule reste adouci face à l’illustration.
- L’oreille garde la jonction soudée de V2. Le pavillon comporte davantage de sections et des reliefs distincts pour le tragus, la conque et les branches de l’anthélix. Le lobe reste pointu et le dos du pavillon encore simplifié.
- Le volume des manches, leur pente et le trajet des bandes sont repris. L’épaule conserve le gabarit léger. Le haut de manche reste une pièce superposée, avec des raccords encore perceptibles. Les doigts ont plus de sections, des plis de volume, un pouce plus ouvert et des ongles ajustés aux phalanges. La courbure des doigts reste régulière. La main en mouvement reste à valider après accord.
- Les 196 210 triangles se répartissent entre corps 26 852, visage et cou 48 936, cheveux 48 462, tenue 48 432 et chaussures 23 528. Le surcoût de 5 744 triangles par rapport à V2 provient des mains, oreilles et bandes de manche. Le master de 1,77 m reste une source artistique statique. Les [budgets de jeu de V2](../master-v2/README.md) restent à tester.

## Contrôles

[Validation du Blender et du GLB](checks.json) · [Analyse des intersections](diagnosis.json). Aucun bord ouvert ou croisement entre triangles non adjacents détecté sur la tête soudée et les deux bras avec mains. Les éléments d’habillage, mèches, cils et ongles comportent des recouvrements. Le contrôle géométrique ne prouve pas la ressemblance ni la qualité en déformation.

Les références et la provenance des matières restent celles de [V2](../master-v2/README.md). Code de visualisation Three.js 0.180.0 sous [licence MIT](THREE-LICENSE.txt). Aucune intervention sur les versions précédentes, le chapitre, les animations ou le rig.

Pour reproduire, installer les dépendances verrouillées du dossier web-chapter et utiliser les outils de V2. Depuis ce dossier, lancer les commandes suivantes dans une copie de travail. La génération réécrit le modèle et les captures.

```sh
sh check.sh
blender -b Master-V21.blend -t 4 --python-exit-code 1 -P validate.py
blender -b Master-V21.blend -t 4 --python-exit-code 1 -P geometry.py -- diagnosis.json
node board.mjs
sh test.sh
node gestures.mjs
```

[Mesures publiques](performance.json) et [gestes](public-test.json). Les trois parcours Chromium de 390 × 844, 844 × 390 et 1 280 × 840 ont abouti sans exception JavaScript. Pincement à deux contacts, rotation, comparaison, vues, référence, argile, filaire et inspection testés. Les deux GLB V2 et V2.1 servis correspondent à leurs empreintes. Les compteurs de rappels de rendu sous SwiftShader sur machine partagée ne prédisent pas la fluidité de Safari sur iPhone. Aucun test physique dans cette passe.
