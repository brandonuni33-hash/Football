> Les mesures historiques ci-dessous précèdent la V3. Voir [le rapport de la V3](V3.md) pour les réglages actuels.

# Le premier match au city

## Décisions reprises

La référence de cette adaptation est [Football, branche feature/stp-football-2d-v0, révision 5b6f388](https://github.com/brandonuni33-hash/Football/tree/5b6f388/prototype/football-2d-control-lab-v1). Ce prototype JavaScript comporte un mode jouable, le document `AI-3V3.md` et une série de tests spécifiques au 3v3. Dans `three-v-three/matchState.js`, les six joueurs de champ et les deux gardiens appartiennent à deux tableaux distincts. La règle retenue est donc **trois joueurs de champ par équipe et un gardien autonome de chaque côté**. Le héros reste joueur de champ pour ce match, y compris si sa préférence de carrière est gardien. L’équipe attaque à droite. La première équipe à trois buts gagne.

Les modules de `src/lab` dérivent du code de cette branche. L’orchestration en TypeScript dans `src/sim.ts` les relie à Rapier dans `src/physics.ts`. Cette simulation n’importe ni Three.js ni le DOM. Les déplacements et décisions restent calculés dans le repère du laboratoire. Le facteur de conversion est de 16 mètres pour 466 unités, ce qui donne une aire de jeu de 32 × 16,2 m et des buts de 4,46 × 2 m.

- `teamBrain.js` attribue trois couloirs en attaque, une responsabilité individuelle à chaque défenseur et trois fonctions défensives. Un seul partenaire IA par équipe vise le ballon libre. Le joueur humain peut naturellement venir disputer cette balle.
- `utilityAI.js` compare l’espace, la pression, la distance, les lignes de passe, les appels et la fenêtre de tir. Un appel augmente le poids d’une passe sûre. Un appel dangereux peut être refusé.
- `ai.js` conserve le repli, la contention et le pressing haut rare. La fermeture est accélérée en zone dangereuse et après 4,5 secondes de possession continue pour éviter qu’un joueur immobile ne gèle le match.
- `movement.js` reprend des fonctions de `simulation.js`. Les appuis et les fenêtres de récupération utilisent `footwork.js` et `ballRecovery.js`. La feinte infléchit l’appui du défenseur qui y réagit. Le tacle dépend de la distance, du face-à-face et de la protection. Rater son geste ralentit la reprise.
- `playerCollisions.js` sépare les joueurs sur le plan horizontal avec glissement latéral. Rapier simule le ballon dynamique de 430 g, la gravité, les rebonds, la clôture, les poteaux et les contacts avec les corps cinématiques. Les touches de conduite corrigent la vitesse du ballon par impulsions. Le porteur peut perdre le contrôle. La balle doit entièrement franchir la ligne avant de modifier le score.

## Ajustements pour le chapitre

Kemi engage pour le héros. La première touche se prépare pendant la passe, et les ordres de frappe et de passe sont mémorisés 0,4 s pour jouer en une touche. Le tir est assisté dans la direction du but adverse. On choisit le côté, la pression et l’angle affectent la précision. Les dimensions des corps, la cadence des touches, les vitesses de passe et de frappe et la vitesse des gardiens sont adaptées à la 3D. Le match s’arrête aussi après 180 s de jeu effectif pour conserver le rythme du chapitre. Un nul est alors possible.

Les gardiens se déplacent latéralement et repoussent le ballon. Pas de prise de balle à la main ni de relance construite. La détection utilise des volumes simples, sans calcul du contact avec chaque chaussure ou doigt. Le ballon peut rester disputé de façon répétitive dans un angle. Les prénoms des adversaires sont provisoires. Les statistiques de passes et tirs comptent les gestes déclenchés. Les tacles comptabilisés dans les statistiques personnelles sont ceux qui ont dépossédé l’adversaire.

## Validation reproductible

Après installation des dépendances, lancer `node --import tsx tests/sim.ts`. Le test utilise des commandes déterministes et le moteur Rapier réel, sans injecter de but. Il vérifie le placement tactique initial, les collisions, les commandes, les frappes anticipées, les changements de possession et chaque franchissement de ligne. Il vérifie aussi que le score reste cohérent et que l’horloge ne repart pas après la fin.

| Commandes simulées | Score | Temps de jeu | Détail |
|---|---:|---:|---|
| Aucune | 0–3 | 38,93 s | Défaite |
| Sprint continu vers le but | 0–3 | 49,95 s | Six arrêts sur l’ensemble du match |
| Pressing et tirs rapprochés | 3–0 | 46,90 s | Trois buts du héros |
| Pressing, passes et tirs | 3–2 | 142,72 s | Sept passes du héros |
| Tirs de plus loin | 2–0 | 180 s | Fin au temps |

Ces résultats proviennent de Node 24, avec une simulation à 60 pas par seconde. Ils ne mesurent ni la fréquence d’affichage ni la facilité de jeu sur un écran tactile. Rapier 0.19.3 affiche un avertissement de dépréciation au chargement du module WASM.
