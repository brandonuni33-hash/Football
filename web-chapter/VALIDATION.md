> Ce rapport concerne la V1. Pour les personnages, la vidéo comparative et les tests de la V2, voir [le bilan V2](V2.md).

# Tests du chapitre 01 · 16 décembre 2026

[Jeu public](https://street-to-pro-city.vercel.app/) · [Galerie des captures Playwright](images/) · [Guide des commandes](COMMANDES.md)

## Contrôles effectués

| Contrôle | Résultat observé |
| --- | --- |
| Compilation | TypeScript strict et Vite 7.3.1 réussis. Fichier JavaScript de 2,91 Mo, environ 1,01 Mo avec gzip, incluant Three.js et Rapier WASM. |
| Textes | Les empreintes des cinq souvenirs, 17 choix et 24 répliques correspondent aux tableaux historiques. Les tests de conclusion couvrent plusieurs résultats et motivations. |
| Modèle animé | Le chargement Three.js valide le maillage skinné, les 17 os et les 14 clips sur 30 instants chacun. Voir les [détails du modèle](ACTEURS.md). |
| Simulation à pas fixe | Les cinq matchs de référence ont donné 0–3, 0–3, 3–0, 3–2 et 2–0, dont une fin au temps. Aucun score n’a été injecté. Voir le [détail des commandes et des temps](SIMULATION.md). |
| Ballon et IA | Vérification du contrôle orienté, jeu en une touche, feinte, protection, appel, changement de rythme, répartition des rôles, interceptions, arrêts et tacles. Les distances minimales entre centres des joueurs ont atteint 0,75 m sur les cinq scénarios. Le test vérifie chaque franchissement et le score après chaque pas. |
| Défenseur bloqué | Lors d’un essai supplémentaire, l’IA poussait le porteur immobile par derrière pendant plus de 40 s. Une trajectoire de contournement limite la plus longue possession de cette séquence à 7,02 s après correction. |
| Tactile Chromium | Deux contacts simultanés pour déplacement et passe visée, boutons contextuels, réinitialisation. Réception, passe et tir confirmés avec les compteurs Rapier. Contrôle de disposition en 844 × 390, 390 × 844, 320 × 568 et 667 × 375. |
| Parcours Chromium | Saisie du nom, personnalisation, choix des cinq souvenirs, lecture des 24 répliques, arrivée au city, passe tactile, pause, changement de qualité, rotation, conclusion et remise du score à zéro. Les pas de simulation sont accélérés après la passe dans ce test. Un deuxième match vérifie un déplacement au clavier puis une frappe enregistrée. |
| Match complet en temps réel | Dans le build de production local sous Chromium, le match sans intervention a affiché 0–1, 0–2, 0–3 puis l’épilogue de défaite. Aucune avance artificielle du temps ni modification des événements. |
| WebKit Playwright 26.0 sous Linux | Le premier passage a détecté un joystick caché. Après correction, le parcours de production de la création au match, les deux orientations, la pause, la qualité et le retour au match rapide sont passés sans erreur JavaScript. Le test WebKit ne couvre pas toute la fin de match. |
| Vercel | Déploiement dpl_5NKSJmBTV6EC7t5nUamyo8vTqoN1 à l’état READY. Sur l’URL publique dans Chromium, réponses HTTP 200 pour la page, les ressources du match, le modèle et les textures. Test d’entrée directe, bouton Tir, horloge, pause et reprise sans erreur JavaScript. |

![Match WebKit](images/WK-City.jpg)

![Deuxième but en temps réel](images/But.jpg)

## Reproduction

Depuis `web-chapter`, installer les dépendances avec `npm ci`. Les scripts ouvrent leur serveur de test et le ferment à la fin. Les captures JPEG sont écrites dans `captures/`. Les captures retenues pour le rapport sont dans `images/`.

```sh
npm run build
node --test tests/story.mjs
node tests/actors.mjs
node --import tsx tests/sim.ts
node tests/controls.mjs
node tests/chapter.mjs
node tests/realtime.mjs
PROD=1 node tests/chapter.mjs
WEBKIT=1 PROD=1 node tests/chapter.mjs
node tests/public.mjs
```

Le test WebKit demande le navigateur Playwright et ses bibliothèques système. Sous Linux, la machine de test a nécessité GTK 4, Graphene, WOFF2, Cairo et LZO. Le moteur Rapier affiche un avertissement de dépréciation au démarrage. Vite signale la taille du fichier JavaScript.

## Limites de cette version

- Aucun essai sur iPhone physique. La fluidité à 60 images par seconde, la chauffe et le confort au pouce restent à mesurer sur appareil. Les mesures de simulation à 60 pas par seconde ne renseignent pas la cadence du rendu. Le paysage offre la meilleure lecture.
- La création utilise les profils, les gabarits et les coiffures. Le modèle facial est commun. Le poste préféré, les pays et les premiers souvenirs sont conservés sans simuler une carrière future. Le héros joue dans le champ même si le poste choisi est gardien.
- Les cases de l’appartement et des retrouvailles sont illustrées et fixes. Pas de doublage. Les dialogues conservent le texte original. Les trois répliques après le match et la limite de 180 secondes sont des ajouts de cette version.
- Le contact entre les pieds et la balle est approximatif. Les gardiens repoussent les tirs, les filets restent fixes et certains duels près des murs peuvent se répéter. Les passes affichées comptent les gestes déclenchés. Les tirs sont orientés vers le but avec visée assistée.
- Une seule rencontre locale contre l’IA. Les résultats et les scènes ne constituent pas une carrière en ligne. La sauvegarde reste liée au navigateur.


## Vérification du dépôt historique

Après récupération de la branche GitHub, les sources et les ressources correspondent aux fichiers testés. Un `npm ci` et un nouveau `npm run build` dans le sous-dossier récupéré ont produit un dossier `dist` identique octet par octet à celui publié sur Vercel. Les 261 tests unitaires à la racine du dépôt Football ont réussi.

Le contrôle global `node scripts/checkArchitecture.mjs` échoue sur trois fichiers historiques du laboratoire 11v11. Les mêmes erreurs sont présentes sur le commit de départ 11ad1a9 vérifié isolément. Il s’agit de `engine.js` (1 170 lignes), `interactionGameplayV7.js` (901 lignes) et `play-11v11-gameplay-lab.js` (742 lignes). Le module adapté `web-chapter/src/lab/ai.js` déclenche en plus un avertissement pour 393 lignes. Aucun fichier du laboratoire 11v11 n’a été modifié.
