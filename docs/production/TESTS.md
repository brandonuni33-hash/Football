# Vérifications de phase 00

Référence 80f5d7a, 17 décembre 2026. Node 24.24.0 disponible contre 22.23.2 déclaré à la racine. Dépendances déjà installées. Refaire sur la version déclarée avant qualification de livraison.

Commande | Portée | Observation
---|---|---
npm run test:unit depuis Football | Métier historique | 261 réussis, zéro échec ou test ignoré
npm run build depuis web-chapter | TypeScript et Vite | Succès, avertissement sur la taille des blocs JS
node --import tsx tests/sim.ts | IA, contacts, actions, scénarios complets | Sortie 0. Inactif 0–3, avant 0–3, pressing 3–0. Possession stationnaire maximale observée 5,17 s
node --import tsx tests/feel.ts | Touches, passe, duel et 15 matchs automatisés | Sortie 0, détail ci-dessous
node tests/continuous.mjs | Perte et reprise dans le laboratoire | Sortie 0, compteur de placement à 1
node tests/one-v-one.mjs | 12 trajectoires en duel | Sortie 0, interception et élimination observées, aucune erreur rapportée
node tests/chapter.mjs | Vite de développement et Chromium logiciel | OK dev, création, souvenirs, appartement, rencontre, quartier, match 1–0 à 180 s, tir clavier vérifié

Les cinq dernières commandes se lancent depuis web-chapter. npm test y échoue car aucun script test n'est défini. Le lanceur npx tsx a rencontré EPERM sur un canal local. Les deux scripts TypeScript ont ensuite été exécutés directement via node --import tsx. Avertissement de paramètres obsolètes à l'initialisation physique. Les [sorties brutes](preuves/) conservent les observations.

Style automatisé | Réaction tous les 4 pas | 9 pas | 15 pas
---|---|---|---
Pressing | 3–0 | 3–0 | 3–0
Collectif | 3–1 | 2–0 | 3–1
Tempo | 3–0 | 3–0 | 3–0
Sprint | 0–3 | 0–3 | 0–3
Protection | 3–0 | 3–0 | 3–0

Le script sprint va toujours vers la droite et désactive notamment le tacle. Les autres poursuivent le ballon. Les trois intervalles de réaction ne constituent pas trois populations indépendantes. Comparer à stratégie égale avec une commande modifiée à la fois, côtés inversés et plusieurs conditions initiales avant de conclure.

## Limites et prochaine qualification

Les mesures antérieures du laboratoire sur SwiftShader indiquaient environ 25 images/s et un intervalle au 95e centile proche de 83 ms. Ce chiffre ne décrit ni le chapitre complet ni un iPhone. Les tests navigateur historiques de la racine, WebKit physique, Godot, Unity, le moteur C++, les scripts Blender et la charge réseau ne sont pas requalifiés ici.

Seuils de travail proposés sur iPhone 13 Safari en mode cible, après chauffe. Relever modèle, OS, résolution interne, qualité et température approximative. Mesurer trois matchs et un duel, entrées simultanées, rotation, arrière-plan et reprise. Séparer temps par pas, intervalles requestAnimationFrame, images effectivement présentées via trace GPU si disponible, et délai geste–réponse par capture externe. Cible 60 images/s, médiane des intervalles ≤ 17 ms, p95 ≤ 22 ms et aucune pause inexpliquée de plus de 100 ms en jeu actif. Sur appareil plus faible, évaluer séparément un palier stable à 30 images/s. Vérifier mémoire et dérive entre première et troisième partie. En l'absence de trace de présentation, signaler la limite.

## Master Character A.01
Les [mesures et contrôles](../../art/master-v1/README.md) concernent un modèle statique sur Chromium à rendu logiciel. Le contrôle 360° et les vues tactiles sont indépendants du jeu. Aucune qualification de locomotion, de contact ou de charge à 22 joueurs.

### Master Character V2 · 17 décembre 2026

[Rapport et preuves](../../art/master-v2/README.md). Relecture Blender, inspection GLB et contrôle de géométrie. Le déploiement public a servi les deux exports corrects. Trois formats Chromium avec interactions tactiles simulées, contrôle du pincement et de la rotation. Les rappels navigateur sous SwiftShader ne permettent aucune conclusion sur le débit de Safari. Aucun match modifié ou testé dans cette passe.

### Revue V2.1

[Géométrie](../../art/master-v21/diagnosis.json) et [test du site](../../art/master-v21/public-test.json). Comparaison orthographique et gestes tactiles simulés sous Chromium. Pas de test de jeu ni de mesure Safari physique dans cette passe.

### Essai V3

[Géométrie de la V3](../../art/master-v3/diagnosis.json) et [comptage des primitives](../../art/master-v3/cost.json). Contrôle du personnage statique dans l’atelier indépendant, sans simulation de match ni test sur appareil physique.

## 17 décembre 2026 · Master V3.1

[Essais du site déployé](../../art/master-v31/performance.json) réussis sur Chromium tactile simulé en 390 × 844, 844 × 390 et 1280 × 840. Zoom, comparaison, référence, matériaux, maillage et rotation sans exception JavaScript. Entre 5,7 et 7,9 rappels rAF par seconde sous SwiftShader. Aucun test matériel iOS. [Diagnostic statique Blender](../../art/master-v31/diagnosis.json) sans auto-intersection sur les maillages du portrait et des bras avec mains.

## Portrait V4

[Parcours Chromium](../../art/master-v4/performance.json) réussi en 390 × 844, 844 × 390 et 1280 × 840 sur le site déployé. Zoom, comparaison V3.1, référence, matériaux, maillage et rotation sans exception JS. Rendu logiciel, aucun iPhone physique. Empreintes du GLB et du Blender vérifiées après réassemblage.
