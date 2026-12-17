# Animation interactive et contacts

## Responsabilités

Le pas logique est fixé à 1/60 s. `game/src/sim.ts` reçoit l’intention humaine, collecte les décisions des autres joueurs, met à jour les capacités, les appuis et les collisions, puis fait avancer la physique de la balle. La durée accumulée par appel est bornée à 250 ms. Le rendu limite son delta à 80 ms. Un appareil très lent peut donc ralentir le jeu. Les axes du terrain historique deviennent X et Z avec un facteur 16/466 m par unité. Rapier simule une balle de masse 0,43 kg, rayon 0,115 m, avec détection continue. Les remises en place des exercices sont explicites.

Les déplacements restent pilotés par le gameplay. La racine visuelle suit le personnage et le bassin conserve ses oscillations locales. La direction de face est distincte du vecteur vitesse, notamment en recul défensif. L’accélération est bornée dans le plan, y compris en diagonale. Le support en cours influence les relances. La vitesse de rotation du corps est amortie. Les pivots, la banque de locomotion et les gestes ponctuels sont arbitrés dans `game/src/motion.ts`. Le poids de chaque piste converge sous la forme `1 − exp(−k dt)` avec k de 16 à 53 s⁻¹. Les poids sont renormalisés, les contributions inférieures à 0,002 écartées. Inclinaison, orientation du tronc et regard s’ajoutent après échantillonnage.

## Appuis et première touche

`legs.ts` résout les deux segments dans l’espace du modèle. La cheville est ancrée dans le terrain sur la phase chargée. La correction s’atténue entre 85 et 175 mm de divergence pour éviter d’étirer la jambe. La longueur de foulée dépend de la taille et de la charge, la phase est plafonnée à 2,52 cycles/s. Le solveur conserve la flexion du genou sur un plan guidé et protège la semelle. Après transfert, le master utilise les points extrêmes de ses chaussures et une compensation verticale du bassin limitée à 45 mm. Les cercles montrent les projections des chevilles du squelette pilote. Ils ne mesurent pas les forces de réaction du sol.

La réception ciblée lit le vecteur du stick et le temps de préparation, saturé après 130 ms. La direction commande la sortie. Une intention neutre amortit le ballon. Le côté d’arrivée, la vitesse, le verrouillage de l’appui, la pression et l’angle affectent distance, dispersion et récupération. Une part résiduelle de la vitesse entrante subsiste. La possession peut être perdue si le ballon sort du rayon de reprise. L’écart projeté est mesuré neuf pas après la réception. Le point affiché dans le studio utilise les quatre surfaces de `contact-target.ts` sur le proxy. Il devient vert lorsque l’erreur absolue de rayon reste sous 13 mm et le produit scalaire dépasse 0,86. Ce diagnostic ne garantit pas que la semelle du master atteint le même point.

Two Feet conserve des impulsions de contact et un guidage de vitesse entre certaines touches. La trajectoire reste indépendante de la transformation du maillage. Le contact en jeu repose sur la portée et la phase. Une validation stricte de chaque impulsion par collision chaussure-ballon reste à faire. Les 3D de studio utilisent un ballon repère fixe. Le terrain est le mode à utiliser pour évaluer la trajectoire.

## Coût et évolutions

Un seul master détaillé, les autres acteurs historiques plus légers, qualité IK réduite pour les partenaires, géométries partagées quand possible, plafond de densité de pixels à 1,5 réduit à 1 si la cadence observée tombe sous 29 images/s. Le GLB de production n’embarque pas les commandes Blender. La page autonome inclut modèles et WASM en base64, ce qui facilite la distribution et augmente le pic mémoire au chargement.

Le faible nombre de clips et la commande directe rendent le mélange paramétrique et la correction locale préférables ici à une recherche de poses à chaque pas. Pas de base de motion matching ni de déplacement par root motion. Le futur réseau devra horodater les entrées, séparer les graines par session et vérifier la reproductibilité de Rapier sur plusieurs plateformes. Aucune autorité réseau implémentée.
