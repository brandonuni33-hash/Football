# Recette V1

## Contrôles effectués

| Contrôle | Constat |
|---|---|
| Régression Foundation | 261 tests unitaires réussis, zéro échec. Pas de modification des règles historiques. |
| Blender 4.3.2 | Réimport des deux GLB. 21 os de déformation, 29 maillages, maximum quatre influences. Une piste de revue sur le runtime et 21 pistes au total sur la banque. |
| Typage et moteur | Compilation TypeScript du moteur, tests historiques de pieds et de sensations, invariants de possession, tirs et contrôles sur Rapier. |
| Studio et terrain | Fichier autonome ouvert dans Chromium avec WebGL logiciel. Pause, image suivante, duo, squelette, changement de modèle, chargement de A, simulation et démarrage du 3 × 3. |
| Curseurs | 27 curseurs dont 17 notes, 3 caractéristiques cachées et 7 paramètres. Test navigateur de la puissance réglée à 20 et 95 avec le reste du profil Élite. Consignes affichées de 18,8 et 31,6 m/s. |
| Affichage étroit | Fenêtre de 390 × 844 pixels, sans dépassement horizontal. Ce test n’émule ni la puce graphique ni le moteur de Safari. |
| Deux pieds | Gestes double contact, tirage, crochet, râteau testés des deux côtés. Les tests vérifient les surfaces et la conservation du ballon sur cette séquence. |
| Match continu | Arrêt à 0–3 au bout de 65,87 s de temps logique, 70 événements. Le résumé du registre et le score du match coïncident. |

## Séquences

Dans `tests/chains.json` et `tests/chains.mjs`, les états doivent survenir dans l’ordre requis. Les boutons simulent des situations ciblées. Les huit contrôles portent sur l’enchaînement logique, sans notation subjective du naturel du rendu.

| Entrée | Observation |
|---|---|
| Course et contrôle orienté | Réception puis conduite et relance jusqu’à 6,74 m/s |
| Sprint, frein, inversion | Freinage puis pivot et nouveau déplacement |
| Conduite, feinte, crochet | Événement de feinte puis nouvelle conduite |
| Contrôle puis passe | Réception enregistrée avant la passe |
| Dribble puis tir | Conduite, frappe puis course |
| Protection et pivot | Sortie de protection avec changement de direction et relance |
| Défense puis tacle | Frein, tacle, reprise puis course |
| Saut et réception | Déclenchement aérien, retour au sol puis course |

## Échantillonnage des chaussures

`tests/ground.mjs` charge le GLB animé sans ses textures. Il évalue les coordonnées déformées des chaussures sur 20 instants de chacun des 20 clips. `tests/ground.json` indique le minimum de hauteur, le maximum du point le plus bas en mm et le nombre d’instants sous −20 mm. La phase aérienne est autorisée. Une pénétration sous −10 mm fait échouer le contrôle final.

Un premier passage sur un sous-échantillon avait signalé jusqu’à −29 mm sur tacle, passe et tir. Le transfert final compense la semelle et la cuisson utilise 60 échantillons/s. Sur les 400 poses finales le minimum arrondi vaut −3 mm sur sprint, −2 sur accélération et −1 en course. Le premier diagnostic porte sur un ensemble différent de sommets. Les valeurs sont des extrema observés, sans garantie entre les échantillons.

La mesure ne couvre ni le glissement horizontal de tous les appuis, ni l’intégralité des croisements vêtement-corps, ni les hauteurs sur terrain accidenté. Les aides IK et la visualisation des contacts permettent une inspection manuelle complémentaire.

## Décision de livraison

Le périmètre validé est celui du laboratoire V1, du transfert vers le master et des interfaces explicites de simulation et de progression. Le produit complet reste en validation. Les 30/60 images/s sur appareils réels, la consommation GPU et mémoire, le ressenti tactile, les variantes acrobatiques, le transfert sans intervention vers une morphologie inconnue et la robustesse des contacts en duel restent à mesurer ou à compléter. Le shader, les poids et le rig n’ont pas été certifiés sur une partie 3D à 22 joueurs. Le 11 × 11 de ce module est événementiel.
