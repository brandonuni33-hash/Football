# Yanis · Skinning V2.1

La branche feature/stp-football-skin-v2-1 part de f1bdf8126b1e272484461418dbca755873f54953. Le rig reste celui de STP Football V2. Les données de positions au repos des 29 maillages et les sorties des pistes des dix actions sont identiques dans les deux exports.

Le script skin.py redistribue les influences existantes sur 18 poses. Il minimise les variations de longueur des arêtes du maillage par étapes, avec rappel vers les poids initiaux, protection du centre du genou et transitions progressives. Les étirements sévères du short sont davantage pénalisés. Le traitement intervient sur la source Blender puis après réduction du maillage pour le GLB. Les corrections sont précalculées, sans calcul supplémentaire en match.

## Validation

Le script strain.mjs échantillonne chaque mouvement à douze instants décalés des images de départ. Il mesure la variation relative absolue de longueur des arêtes de 1 mm ou plus, dans chaque bande anatomique. Les pourcentages ci-dessous sont les moyennes quadratiques de ces variations. Ils incluent compression et étirement. Une diminution indique une meilleure conservation locale des longueurs sur ces poses. Elle ne mesure pas directement la qualité visuelle.

| Zone | V2 | V2.1 |
|---|---:|---:|
| Genoux | 16,16 % | 12,66 % |
| Chevilles, chaussettes | 8,14 % | 6,89 % |
| Hanches, short | 11,66 % | 9,95 % |
| Épaules, manches | 4,44 % | 4,16 % |
| Coudes | 10,60 % | 8,91 % |
| Taille, maillot | 4,04 % | 3,72 % |

Les fichiers strain indiquent la zone, le nombre d’arêtes par pose, la moyenne quadratique, les percentiles 95 et 99 puis le maximum en %. Le pire cas du short passe de 133,08 à 100,83 %. Il reste une forte déformation locale en flexion extrême. La profondeur du genou gauche reste à 100,7 mm pour 103,4 mm au repos. Les résultats des tests d’appui et des trois morphologies sont inchangés. Réimport Blender validé avec 45 os, 34 886 sommets, quatre influences maximum et une erreur maximale de normalisation de 1,39 × 10⁻⁷.

## Inspection et limites

Dans le labo, choisir Flexion profonde, activer Maillage et tourner le joueur de trois quarts arrière. Dans Skinning, sélectionner une zone pour afficher les influences de l’os des deux côtés. Revenir à Rendu normal pour observer les plis. Les huit cartes de poids et la restauration des matériaux ont été testées en mémoire. La vue exige WebGL 2. Aucun test visuel sur iPhone ni vérification exhaustive des collisions de tissu. Les plis dynamiques et les corrections musculaires par morph targets restent hors de cette passe.

Depuis performance, suivre les commandes de STP-Football-V2.md en remplaçant le nom du fichier Blender généré par Yanis-STP-Humanoid-V2.1.blend. Comparer les exports avec node humanoid/strain.mjs chemin/vers/modele.glb. Le correctif skin.patch s’applique à la racine du dépôt V2. Les fichiers web sont prêts à servir en HTTPS.
