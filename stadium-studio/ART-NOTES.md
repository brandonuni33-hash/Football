# Passe artistique · terrains de début de carrière

La référence est **le City original du chapitre**, pas les blocs de la première version du studio. Restent inchangés : scène originale, dimensions et règles terrain, intégration jeu et autres stades.

Trois lieux reçoivent une scénographie dédiée : le municipal **Les Tilleuls**, le **Campus des Rives** et le **Stade des Rives**. La couche ajoute une rue et ses bordures, un accueil identifiable en vue extérieure, des façades et volets modelés, des auvents, bancs, clôtures, plantations, véhicules, des revêtements avec patine et des ombres peintes. Le centre de formation conserve son aire annexe ; le régional conserve ses tribunes supplémentaires. Les plantes utilisent l'atlas d'origine du City ; la géométrie des bâtiments du City et ses fichiers restent intacts.

Contrôles visuels successifs :
1. Le premier essai densifiait les bords, mais le brouillard teintait trop la pelouse et le feuillage polygonal portait moins bien la direction artistique.
2. Transposition de l'atlas des platanes, atténuation de la brume et ajout d'une rue. Les caméras extérieures montraient encore un mur de service et du terrain vide.
3. Reprise des entrées, menuiseries, matériaux et cadrages. Le terrain au-delà des bords se prolonge davantage. La comparaison est faite sur de vrais rendus WebGL, pas des illustrations de concept. La vue extérieure du municipal rend le travail le plus visible.

À la date de cette passe, 29 tests Node réussissent. Les budgets mis à jour figurent dans `qa/geometry-budget.json`. Les anciens résultats du rapport de production couvrent **le build précédent**. Le banc Chromium/SwiftShader vérifie le rendu et les commandes, pas les performances sur un téléphone physique. Les façades proches restent stylisées et les grands stades n'ont pas reçu cette passe.

- [Les Tilleuls, extérieur](https://stp-stadium-studio.vercel.app/?terrain=amateur&cam=exterior)
- [Centre de formation, aérienne](https://stp-stadium-studio.vercel.app/?terrain=academy)
- [Stade régional, aérienne](https://stp-stadium-studio.vercel.app/?terrain=regional)
