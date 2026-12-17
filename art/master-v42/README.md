# Street to Pro · Master Character 4.2

[Examiner le profil en 3D](https://stp-atelier-master-v42.vercel.app/?vue=visage&profil&compare=1) · [Joueur entier](https://stp-atelier-master-v42.vercel.app/) · [Planche](STP-V42.jpg)

**Étape A, validation artistique en attente.** Le joueur reste dans sa pose de référence. Le film montre la rotation de la caméra autour du maillage. Le chapitre 3v3, la conduite, les commandes, les clips et les collisions restent inchangés.

![Comparatif du profil et de la silhouette](STP-V42.jpg)

## Points à juger

- En profil, faire glisser le séparateur sur le menton. La tête avance légèrement au-dessus du cou. La nuque, le dessous de la mâchoire, le larynx et le creux derrière les oreilles ont été repris. Le regard reste fixe.
- En pied, vérifier la carrure puis les jambes. Les bras sont remodelés par sections mesurées entre le poignet et la manche. Les paumes sont réorientées et les doigts moins recourbés. La jonction du short et du maillot a été ajustée.
- Dans le sélecteur d’angle, choisir Genoux, Bras ou Nuque. La nouvelle géométrie des jambes détaille les rotules, les quadriceps et la transition vers les mollets. La silhouette des chaussettes est resserrée.

## Validation du fichier

Le [contrôle de réimportation](roundtrip.json) mesure 1,770 m, semelles à 0, 33 pièces, 16 matériaux et 6 images intégrées. Le [décompte](cost.json) passe de 224 262 à 235 110 triangles, soit 10 848 ajoutés aux jambes. La version détaillée sert à la revue. Le budget d’un joueur en match reste à établir.

Le [diagnostic géométrique](diagnosis.json) ne relève aucune auto-intersection de triangles non adjacents sur le portrait, les bras avec les mains et les jambes en pose neutre. Il reste des bords ouverts, des recouvrements entre pièces, notamment aux manches et aux chaussettes, et des croisements dans les cheveux, les surpiqûres et les lacets. Le gabarit interne masqué ne constitue pas un corps continu prêt pour le changement de tenue. Le profil reste une interprétation. L’éclairage partiellement peint et les mèches sont encore perceptibles de près. Aucun test de flexion avant le squelette.

Les [tests locaux](performance.json) ont exercé le comparateur, le zoom, les références, les angles, les matériaux et la rotation en 390 × 844, 844 × 390 et 1280 × 840. Aucune exception JavaScript. Les cadences sont celles d’un rendu logiciel Chromium SwiftShader pendant un export vidéo concurrent. Elles ne prédisent pas les performances sur téléphone. L’atelier déployé et son relevé de triangles répondent en HTTP 200. Les 13 empreintes du [manifeste](manifest.json) correspondent aux fichiers déployés.

## Reproduire et contrôler

Avec les dépendances npm du dossier web-chapter, Blender 4.3.2, Python, NumPy et FFmpeg, depuis art/master-v42 dans une copie propre de cette branche, lancer les commandes suivantes.

```sh
(cd ../master-v41 && sh restore.sh)
sh restore.sh
sh pack.sh
blender -t 4 -b Master-V42.blend --python-exit-code 1 -P verify.py
sh local.sh smoke.mjs
sh local.sh inspect.mjs
node board.mjs
sh film.sh
```

Pour consulter la visionneuse en local après préparation, lancer `python -m http.server 8420 --bind 127.0.0.1`. Le film comporte 558 images en 960 × 1200 à 30 i/s. Les textures et le maillage sont éditables dans Blender. Pour refaire la sculpture depuis la V4.1, utiliser `sh build.sh` dans une copie. Cette commande remplace les exports locaux, sans régénérer les parties archivées ni leurs empreintes. Garder les modifications manuelles dans un autre fichier. Historique et licences dans [V3](../master-v3/README.md), [V4](../master-v4/README.md) et [Three.js](THREE-LICENSE.txt).
