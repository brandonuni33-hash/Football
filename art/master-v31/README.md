# STP · Portrait A01 sur base HM08 · V3.1

[Ouvrir le portrait](https://stp-atelier-master-v31.vercel.app/?vue=visage) · [Comparer avec la V3](https://stp-atelier-master-v31.vercel.app/?vue=visage&compare=1) · [Source Blender](Master-V31.blend) · [Export](Master-V31.glb)

Dans Visage, choisir Référence pour afficher le portrait original. Comparer permet de déplacer la séparation entre les deux modèles. Choisir Main et faire tourner la caméra pour contrôler le pouce et les espaces entre les doigts.

| Original | Face | Trois quarts | Profil |
|---|---|---|---|
| ![A01](Source.png) | ![Face](face.jpg) | ![Trois quarts](trois.jpg) | ![Profil](profil.jpg) |

| Profil opposé | Trois quarts opposé | Nuque | Dos |
|---|---|---|---|
| ![Profil](gauche.jpg) | ![Trois quarts](troisG.jpg) | ![Nuque](nuque.jpg) | ![Dos](dos.jpg) |

| Argile | Sans coiffure | Main | Doigts |
|---|---|---|---|
| ![Face](craneface.jpg) | ![Crâne](craneprofil.jpg) | ![Main](main2.jpg) | ![Doigts](main.jpg) |

## Changements

Les corrections dans refine.py déplacent les sommets du gabarit V3 avant subdivision. Elles portent sur les pommettes, la mâchoire, les arcades, l’ouverture des yeux, les ailes et la pointe du nez, la projection des lèvres et du menton et l’orientation du pavillon. Les mains sont raccourcies et les doigts rapprochés et fléchis avec une correction distincte du pouce. Les vêtements et la coiffure restent ceux de la V3.

Source.png est le portrait de référence du dossier fourni. Macro.png sert à calculer la carte de teint Complexion.png par projection frontale partielle avec masquage autour des yeux et des sourcils. Les UV anatomiques d’origine restent dans le fichier Blender avec les UV du portrait. Le profil est interprété. Le regard reste statique et les sourcils trop réguliers. Les doigts manquent encore de détails aux phalanges. La fermeture du poing et les déformations ne sont pas validées. Aucun rig ni changement du jeu.

[Diagnostic](diagnosis.json) et [coût](cost.json). Les 208 726 triangles du modèle habillé excluent le gabarit masqué. Le portrait et les bras ne présentent aucune paire de triangles en auto-intersection au contrôle BVH en pose neutre. Des bords ouverts et des recouvrements entre pièces subsistent notamment aux yeux, aux cheveux et au col. Revue artistique uniquement.

## Reproduction

Voir [provenance HM08 et licences](../master-v3/README.md) et [Three.js MIT](THREE-LICENSE.txt). Illustrations fournies pour STP, droits commerciaux à confirmer. Depuis ce répertoire avec Blender 4.3.2, NumPy, Pillow, SciPy et les dépendances de web-chapter installées, régénérer dans une copie de travail.

```sh
sh run.sh
blender -t 4 -b Master-V31.blend -P geometry.py -- diagnosis.json
node board.mjs
URL=https://stp-atelier-master-v31.vercel.app/ node smoke.mjs
```

[Mesures du navigateur](performance.json) sous Chromium et SwiftShader. Les intervalles entre rappels rAF en rotation automatique ne mesurent pas la cadence sur iPhone.
