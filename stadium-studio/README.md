# STREET TO PRO · Stadium Studio V1
Atelier Three.js autonome. L'exécution et le code de jeu du chapitre ne sont pas modifiés. Le branchement à un match, la validation artistique et les benchmarks sur téléphone restent distincts de cette démonstration.

## Démarrer
```sh
npm ci
npm test
npm run dev
npm run build
npm run preview
```

- **City Les Bleuets** : décor du chapitre (base 32 × 16,2 m et cages 4,46 × 2 m), textures et citadine originales. Les dimensions/éléments structurels de cette variante sont verrouillés car les marquages et une partie des ombres sont dans la texture.
- Le reste du catalogue combine des lieux fictifs pour la carrière et des études libres nommées pour le travail interne. Les valeurs d'un preset ne constituent pas une fiche d'un stade réel. Voir [références sourcées](REFERENCES.md). Noms, logos et architecture des études nommées ne sont pas préqualifiés pour la commercialisation.
- Choisir une caméra, modifier les paramètres et figer une vue pour la comparer à un autre réglage. Sauvegarder restaure la dernière variante sur le navigateur courant. Graphisme Faible/Moyen/Élevé : densité des sièges, du public, résolution de rendu et courbes. Les ambiances de météo changent la luminosité et le brouillard ; ce ne sont pas des simulations physiques.
- Export JSON version 2 : preset, unités, axes, format, limites, cages et points d'apparition. Il n'embarque pas de maillage collision : utiliser les limites/états documentés, pas la géométrie décorative comme source de vérité physique. Les profils 3v3/5v5/7v7/11v11 sont choisis selon la taille de l'aire, pas une homologation réglementaire.
- GLB : export visuel, pas un format de sauvegarde du studio. Les instances utilisent EXT_mesh_gpu_instancing ; vérifier le support et les couleurs d'instances dans l'importeur cible. PNG : image de la caméra courante.
- Les chiffres à l'écran correspondent aux triangles comptabilisés par le renderer, aux appels de rendu, à la cadence médiane du navigateur et au délai de génération + premier rendu. Ni les triangles réellement visibles après pixels masqués ni les performances d'un match complet ne sont déductibles de ces compteurs.

## Validation
[Procédure de QA reproductible](qa/README.md) et [rapport de production](PRODUCTION-REPORT.md). La PR reste en brouillon. Une prévisualisation déployée n'est pas une validation finale.

Dernière évolution : [passe artistique des premiers terrains](ART-NOTES.md), avec comparatif par rapport au City d'origine.

[Études des onze enceintes réelles : sources photo et passe d'ambiance](ARENA-ART.md).

[Sièges et tribunes : géométrie des gradins et détail à proximité](SEATING-ART.md).
