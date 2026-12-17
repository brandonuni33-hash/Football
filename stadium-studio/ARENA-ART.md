# Grandes enceintes · passe d'ambiance à partir de photos

Études stylisées destinées à l'atelier. Les photographies guident les proportions, l'éclairage et la silhouette ; aucune n'est intégrée en texture. Aucun logo, tifo, lettrage protégé ou modèle de stade tiers n'a été récupéré. Les associations de couleurs et noms des études ne valent pas autorisation commerciale. Le City, les trois terrains artistiques et le moteur du jeu ne sont pas modifiés dans cette passe.

| Étude | Référence visuelle | Traduction dans le studio |
|---|---|---|
| Marseille | [SCAU, architectes](https://www.scau.com/fr/project/stade-velodrome), [Bouygues Construction](https://www.bouygues-construction.com/en/activities/sports-tourism-and-leisure/sport-tourism-leisure/stade-orange-velodrome) | Continuité de la membrane, ondulations hautes sur les côtés, diagonales sous la couverture, gradins serrés et bleus pâles. |
| Bordeaux | [Herzog & de Meuron](https://www.herzogdemeuron.com/exhibitions/stadium-nouveau-stade-de-bordeaux/) | Colonnade fine, socle surélevé, marches larges, vitrage en retrait, horizontale du toit. |
| Dortmund | [Borussia Dortmund](https://www.bvb.de/de/en/signal-iduna-park.html) | Une grande tribune jaune raide derrière le but, pylônes et câbles, angles ajourés et drapeaux génériques. |
| Munich | [Herzog & de Meuron](https://www.herzogdemeuron.com/projects/205-allianz-arena/) | Trois anneaux imbriqués et peau losangée, éclairée en rouge côté extérieur le soir. |
| Milan | [Exploitant San Siro](https://sansirostadium.com/the-stadium/?lang=en) | Rythme des trois niveaux, rampes tournantes et poutres rouges : l'identité se lit surtout en extérieur. |
| Wembley | [Populous](https://populous.com/showcases/wembley-stadium) | Arche fine et haute, toiture annulaire et quelques câbles lisibles isolés contre le ciel. |
| Madrid | [Schlaich Bergermann Partner](https://www.sbp.de/en/project/santiago-bernabeu-stadium/) | Habillage métallique horizontal et retours arrondis. Ce n'est pas un modèle du toit mobile. |
| Camp Nou historique | [Arquitectura Catalana](https://www.arquitecturacatalana.cat/en/works/camp-nou), [FC Barcelona](https://espaibarca.fcbarcelona.com/en/spaces/future-spotify-camp-nou) | Trois niveaux ouverts, asymétrie sur la tribune haute, couverture partielle et bâti en fond de scène. Ce n'est pas le stade rénové. |
| Paris | [Ville de Paris](https://www.paris.fr/pages/le-parc-des-princes-des-courses-cyclistes-au-temple-du-football-33335), [PSG](https://www.psg.fr/en/the-club/facilities/parc-des-princes/overview) | Nervures de béton répétées, continuité du bowl et tonalité nocturne froide. |
| Lisbonne | [UEFA](https://www.uefa.com/uefachampionsleague/news/0214-0e89ff2669bd-575ad48c5e4d-1000--estadio-do-sport-lisboa-e-benfica/), [Benfica, brochure illustrée](https://media.slbenfica.pt/-/media/BenficaDP/Images/generic_content_pages/slbusiness/eventos/BEventosPT1.pdf#page=5) | Quatre arches rouges de la couverture, gradins rouges et clairs. |
| Buenos Aires | [Boca Juniors](https://www.bocajuniors.com.ar/la-bombonera), [Tourisme Buenos Aires](https://turismo.buenosaires.gob.ar/es/otros-establecimientos/estadio-de-boca-juniors-la-bombonera?dsd=VI22) | Tribunes serrées en fer à cheval et façade verticale basse en largeur, visible depuis le terrain. |

## Boucle de revue

1. **Référence du studio** : prévisualisation isolée du commit `48e96ad`. Les vues de jeu coupaient la toiture ; les angles des tribunes ne se rejoignaient pas visuellement.
2. **Volume** : toiture et tribunes suivent la même courbe. Allées, passages, anneaux et densité de foule en atlas. Recul de caméra pour inclure la toiture sans masquer le terrain.
3. **Ambiance** : couleurs de foule et drapeaux originaux, modelé doux des éclairages sur la pelouse, nervures de couverture, places d'accès et silhouettes d'enceinte. Corrections après captures : retrait des caméras aériennes/extérieures, lumière des façades et matériaux de sous-face.
4. **Limites** : foule et drapeaux essentiellement statiques, lumière non photométrique, extérieurs encore simplifiés, bancs d'essai Chromium/SwiftShader et émulation mobile uniquement. Les 11 études ne sont pas des répliques ni prêtes pour un match livré. Les évaluations de la campagne précédente ne s'appliquent pas à cette géométrie.

Le budget hors champ est reproductible via `node qa/scene-totals.mjs`. Choisir « Faible » pour le profil mobile ; n'interpréter ni les appels de rendu ni le rythme rAF du logiciel comme des FPS sur iPhone.

## Preuves de cette passe

42 tests Node passent. 68 captures exportées dans Chromium Linux/WebGL2 et 6 en émulant une fenêtre tactile 390 × 844 avec niveau Faible. La correction spécifique au mur jaune a été testée séparément. [Données de rendu par vue](qa/arena-photo-report.json). Les 30 premières captures témoin proviennent du build archivé `48e96ad`, plus les angles témoins des quatre enceintes ajoutées ensuite. Aucun FPS sur téléphone mesuré.

| Étude | Appels de rendu (caméra gameplay bureau) | Triangles dans cette vue |
|---|---:|---:|
| marseille | 24 | 29 850 |
| bordeaux | 27 | 36 946 |
| munich | 24 | 37 850 |
| milan | 26 | 57 734 |
| london | 26 | 37 934 |
| madrid | 24 | 36 738 |
| barcelona | 24 | 33 560 |
| paris | 24 | 31 638 |
| lisbon | 24 | 31 662 |
| buenosaires | 24 | 27 536 |
| dortmund | 27 | 23 106 |

Émulation mobile, caméra gameplay (jour) : marseille 18 002 triangles / 24 appels, bordeaux 22 670 triangles / 27 appels, dortmund 14 484 triangles / 27 appels.
