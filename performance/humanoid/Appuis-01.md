# Yanis · Appuis 01

Lot expérimental pour le laboratoire V2.1, sans modification de Dot. Dans le laboratoire, sélectionner un mouvement, ralentir puis afficher les repères Talon et Pointe. Les quarts et demi-tours s'arrêtent en fin de geste. Lecture les relance.

| Actions | Durée | Appuis alternés |
|---|---:|---:|
| PivotG90, PivotD90 | 1 s | 4 |
| PivotG180, PivotD180 | 1,6 s | 7 |
| TourG, TourD | 2,8 s | 13 |
| Appuis | 1,6 s | 8 |
| FeinteG, FeinteD | 1,1 s | 4 |

Gauche positive autour de Y dans le GLB. Les rotations sont déjà intégrées au bassin. Éviter de doubler le virage avec une rotation du joueur. Animation procédurale sur place avec résolution des deux segments de jambe et cible de cheville. Aucun ballon, aucune capture réelle. Les clips restent à évaluer visuellement sur téléphone et à raccorder aux entrées F1.

## Contrôle

Depuis performance, générer avec Blender 4.3.2 en ouvrant assets/STP-Master-Rig-V1.blend et en lançant humanoid/build.py. Vérifier la source avec humanoid/production.py puis le GLB avec humanoid/check.py. Lancer node humanoid/inspect.mjs et node humanoid/turns.mjs. Pour la prévisualisation hors dépôt, servir web par HTTP.

Les 18 essais de pivot sur 1,58 m, 1,70 m et 1,90 m échantillonnent le GLB à 60 Hz. Angle cumulé talon-pointe de chaque chaussure conforme à 0,1° près. Écart maximal de rotation entre pieds de 30,01°. Distance 3D entre les chevilles au minimum de 21,42 cm. Après correction verticale du laboratoire, la semelle la plus basse reste à moins de 2 mm du sol. Ces mesures ne certifient ni le glissement horizontal nul ni le débit graphique.
