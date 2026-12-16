# Le city

La scène suit les chartes visuelles historiques du dépôt Football et le souvenir illustré de `ui/verticalSlice/memoryVisuals/city.js`. Le soleil perce entre les logements, les grillages ferment le fond et les lignes ressortent sur le bitume usé. Les teintes bleu pétrole et terre cuite distinguent la surface de jeu des trottoirs. Le quartier est fictif.

## Ressources

Le modèle de citadine et les textures WebP sont des créations procédurales originales. Le générateur est dans `tools/city.mjs`. Après installation des dépendances, `node tools/city.mjs` les reconstitue sous `public/city/`. Pour utiliser son propre exécutable Chromium, renseigner la variable CHROMIUM. La reconstruction est facultative. Le navigateur charge les ressources déjà produites.

Les immeubles, les balcons, les bancs, les cages et les poteaux utilisent des géométries partagées. Le feuillage repose sur deux plans croisés par arbre. Les façades partagent un atlas. Les ombres des bâtiments, des arbres et de la clôture sont intégrées à la texture du terrain. Les ombres mobiles dépendent du réglage du moteur de rendu.

## Contrôle isolé

Sur Chromium en WebGL 2 avec SwiftShader, quatre vues à 1 250 × 710 ont été rendues depuis une scène Three.js contenant uniquement le décor. Le compteur de rendu de Three.js donne 9 appels de dessin et 18 342 triangles par vue, hors joueurs, ballon, interface et passes d’ombres. Ce test ne mesure pas le débit d’images sur un iPhone.

## Limites

L’avant du terrain conserve une bordure basse pour éviter de cacher le ballon. Les filets sont fixes. Les véhicules restent garés. La météo et la lumière ne changent pas en cours de match. Le générateur de marquage utilise les dimensions du chapitre, 32 m × 16,2 m. Si elles changent, il faudra aussi ajuster les coordonnées dans le générateur et recalculer la texture.
