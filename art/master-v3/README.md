# STP · Essai V3 sur base MakeHuman HM08

[Atelier](https://stp-atelier-master-v3.vercel.app/) · [Comparer les visages](https://stp-atelier-master-v3.vercel.app/?vue=visage&compare=1) · [Blender](Master-V3.blend) · [GLB](Master-V3.glb)

Essai séparé du 17 décembre 2026 à partir de la V2.1. Aucune substitution dans le chapitre ou le duel. L’objectif est de juger les volumes de la tête, les oreilles et les mains sous les mêmes lumières. Faire glisser la poignée de comparaison puis activer Ortho, Visage, Main ou Buste. Les vues en argile montrent également les supports géométriques des cheveux.

| Visage | Profil | Trois quarts | Nuque |
|---|---|---|---|
| ![Face](face.jpg) | ![Profil](profil.jpg) | ![Trois quarts](trois.jpg) | ![Nuque](nuque.jpg) |

| Silhouette | Dos | Main |
|---|---|---|
| ![Avant](avant.jpg) | ![Dos](arriere.jpg) | ![Main](main2.jpg) |

## Fabrication

La base HM08 et la cible masculine jeune adulte sont extraites du dépôt officiel MakeHuman. Le groupe body compte 13 380 sommets connectés et 13 378 quadrilatères. Les coordonnées sont adaptées au gabarit habillé de STP, avec ajustement des bras, des jambes et du cou. Les UV MakeHuman sont conservés sur les parties anatomiques. Le fichier Blender conserve un gabarit complet masqué pour édition. Seules les zones utiles au modèle habillé sont exportées après subdivision. Les cheveux, vêtements et chaussures proviennent de V2.1. Les iris, les sourcils et le bord des paupières ont été adaptés. Teinte et occlusion sont calculées par sommet, avec un échantillonnage partiel de la référence de face.

Le profil et le raccord des oreilles sont les points forts. Le visage est encore trop adulte par rapport à la planche. Les doigts sont écartés, le regard fixe, les épaules et la base du cou à reprendre. Le gabarit caché sous la tenue demande une reprise avant changement de kit ou rigging. Les surfaces découpées comportent des bords ouverts sous les vêtements et les yeux et cils chevauchent la peau. Aucun test de déformation, de match ou de performance sur téléphone physique.

[Contrôle géométrique](diagnosis.json) et [relevé par nœud](cost.json). La V3 habillée totalise 208 726 triangles contre 196 210 en V2.1. Le GLB de 8 719 524 octets contient 42 primitives et 15 matériaux. Il reste destiné à la revue statique.

## Sources et licences

- [base.obj](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj) conservé dans hm08.obj et [caucasian-male-young.target](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/targets/macrodetails/caucasian-male-young.target) dans young.target. Les deux fichiers originaux conservent leur en-tête CC0 et les crédits. [Licence des ressources principales](https://static.makehumancommunity.org/about/license.html).
- [V2.1](../master-v21/README.md) et illustrations de la direction créative. Les droits des images et de l’écusson restent à vérifier avant diffusion commerciale. Three.js et extensions sous [licence MIT](THREE-LICENSE.txt).

Sous Linux avec Blender 4.3.2, Python, NumPy, Pillow, SciPy, Node et les dépendances verrouillées de web-chapter, exécuter dans une copie de travail les commandes suivantes. Elles régénèrent les fichiers V3.

```sh
sh run.sh
blender -t 4 -b Master-V3.blend -P geometry.py -- diagnosis.json
node board.mjs
URL=https://stp-atelier-master-v3.vercel.app/ node smoke.mjs
```

Pour examiner les exports sans reconstruire le modèle, lancer `sh pack.sh` puis `python -m http.server 8137` depuis ce dossier.

[Essais du site public](performance.json) sous Chromium, rendu logiciel SwiftShader et interactions tactiles simulées. Les formats 390 × 844, 844 × 390 et 1 280 × 840 passent le parcours de comparaison, de zoom, de cadrage et de changement des matériaux sans exception JavaScript. Les mesures rAF ne prédisent pas la cadence sur Safari.
