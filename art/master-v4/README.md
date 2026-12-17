# STP · Portrait V4

[Visage](https://stp-atelier-master-v4.vercel.app/?vue=visage) · [Comparer avec V3.1](https://stp-atelier-master-v4.vercel.app/?vue=visage&compare=1) · [Comparer avec A01](https://stp-atelier-master-v4.vercel.app/?vue=visage&a01&compare=1)

| Face | Trois quarts | Profil | Nuque |
|---|---|---|---|
| ![Face](face.jpg) | ![Trois quarts](trois.jpg) | ![Profil](profil.jpg) | ![Nuque](nuque.jpg) |

Revue artistique sur la [base V3.1](../master-v31/README.md). Gabarit MakeHuman HM08 conservé. Déformations des sommets pour la mâchoire, les pommettes, les paupières, les oreilles et le relief du cou. Les sourcils utilisent la texture issue de la macro fournie. Cartes de couleur, normales et rugosité générées par refine.py. Les éclairages du comparateur sont communs aux deux versions. Le profil reste une interprétation. L’expression est fixe, la peau conserve des ombres de la référence et les sourcils restent plats en lumière rasante. Les cheveux, les mains et la tenue sont repris de la version précédente.

Exécuter `sh restore.sh` dans une copie propre pour reconstituer le Blender et le GLB et contrôler les empreintes SHA-256. Le navigateur assemble les parties GLB directement. Pour reconstruire, utiliser les dépendances et licences de V3.1, puis `sh run.sh`, `node board.mjs`, `blender -t 4 -b Master-V4.blend -P geometry.py -- diagnosis.json` et `URL=https://stp-atelier-master-v4.vercel.app/ node smoke.mjs`. Pour servir les fichiers déjà générés, utiliser `sh pack.sh` puis `python -m http.server 8137`.

[Diagnostic Blender](diagnosis.json) · [Répartition des triangles](cost.json) · [Tests Chromium](performance.json)

224 262 triangles au total dont 68 672 pour le visage avec le cou et les yeux. Le contrôle BVH de la peau du portrait ne détecte aucune auto-intersection en pose neutre. Il reste des bords ouverts et des chevauchements entre pièces distinctes. Les mesures de rotation sur SwiftShader ne permettent aucune conclusion sur iPhone. Aucune modification du jeu ou du rig.
