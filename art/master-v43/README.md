# Street to Pro · Master Character 4.3

[Visage en 3D](https://stp-atelier-master-v43.vercel.app/?vue=visage) · [Comparer de face](https://stp-atelier-master-v43.vercel.app/?vue=visage&compare=1) · [Comparer de profil](https://stp-atelier-master-v43.vercel.app/?vue=visage&profil&compare=1)

**Étape A · Revue artistique du personnage.** Faire glisser le séparateur entre les deux versions. Le sélecteur d’angle propose aussi Regard, Bras et Nuque. Les vues des deux versions utilisent la même lumière et le même cadrage.

![V4.2 puis V4.3 par paire](STP-V43.jpg)

## Modifications

- [Regard](yeux.jpg) — iris noisette avec une pupille plus petite, un reflet principal et un liseré sombre. Le blanc apparaît sous l’iris. La paupière supérieure suit une inclinaison légère. Le tracé des sourcils est resserré autour de leur arc.
- [Trois quarts](trois.jpg) et [profil](profil.jpg) — arête et pointe du nez lissées, ailes affinées. Tempes et mâchoire resserrées, pommettes adoucies, oreilles réduites, dessous du menton remonté et raccord avec le cou creusé.
- [Coude](coude.jpg) et [avant-bras](brasDos.jpg) — transition de la manche vers le coude amincie, volume musculaire réparti sur l’avant-bras et poignet redessiné. À 1,17 m du sol, la section horizontale du bras passe de 83,60 à 69,26 mm de large dans cette pose. Ce relevé dépend de l’orientation du bras.
- [Main](main2.jpg) — les quatre doigts longs ont été épaissis autour de leurs axes individuels et légèrement raccourcis. Le pouce a reçu une correction distincte. Les [mesures de section](measure.json) permettent de vérifier la différence. Les vêtements, les cheveux et le bas du corps conservent leur géométrie.

## Contrôles et limites

La [réimportation dans Blender](roundtrip.json) restitue 33 pièces, 16 matériaux, sept images intégrées et 235 110 triangles, soit le même total que la V4.2. Hauteur de 1,77 m et semelles au sol. Le [contrôle géométrique](diagnosis.json) ne relève aucune auto-intersection de triangles non adjacents sur le portrait ni sur les bras et les mains en pose neutre. Des bordures restent ouvertes. Des chevauchements persistent entre pièces, notamment aux manches et aux yeux, et dans les cheveux, les lacets et les coutures. Le gabarit interne masqué reste celui de la V4.2.

Le regard est fixe et les reflets des iris sont peints. L’expression, la flexion des coudes et la prise de balle ne sont pas animées. Le film est une inspection par déplacement de caméra. Le chapitre, les contrôles du match et les animations existantes restent inchangés.

[Tests du comparateur](performance.json) sous Chromium avec rendu logiciel, à 390 × 844, 844 × 390 et 1280 × 840. Les mesures de cadence prises pendant l’export ne permettent pas de conclure sur iPhone. Les 14 empreintes du [manifeste](manifest.json) correspondent aux fichiers déployés. La page publique du comparateur et son relevé de triangles répondent en HTTP 200.

## Reproduction

Depuis art/master-v43 sur la branche dédiée, avec Blender 4.3.2, Python, NumPy, FFmpeg et les dépendances npm du dossier web-chapter installées.

```sh
(cd ../master-v42 && sh restore.sh)
sh restore.sh
sh pack.sh
blender -t 4 -b Master-V43.blend --python-exit-code 1 -P verify.py
blender -t 4 -b Master-V43.blend --python-exit-code 1 -P measure.py
sh local.sh smoke.mjs
sh local.sh inspect.mjs
node board.mjs
sh film.sh
```

Pour consulter la visionneuse après préparation, lancer `python -m http.server 8430 --bind 127.0.0.1`. Les fichiers assemblés sont éditables directement. Pour répéter la sculpture à partir de la V4.2, exécuter `sh build.sh` dans une copie séparée, car le script réécrit les modèles, les parties et les empreintes locales. Relancer ensuite les contrôles et la génération du manifeste avec `python manifest.py`. Voir les sources et licences de [V3](../master-v3/README.md), [V4.2](../master-v42/README.md) et [Three.js](THREE-LICENSE.txt).
