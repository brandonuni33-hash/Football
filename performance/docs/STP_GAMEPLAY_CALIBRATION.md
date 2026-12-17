# Calibration et résultats

Les mesures sont celles du code livré. Les coefficients sont des hypothèses de conception. Une preuve de sensibilité ne constitue pas un étalonnage sur une cohorte de jeunes joueurs.

## Terrain physique à 60 Hz

`tests/validate.mjs` recrée des matchs calibrés. Le contrôle varie seul pour la première touche sur une passe au sol dans l’axe, direction de sortie maintenue. La puissance varie seule pour la vitesse de balle horizontale au premier pas après la libération. Pour la course, vitesse et accélération varient ensemble. Les tests de sensibilité les isolent par ailleurs.

| Note | Écart des centres à +150 ms (m) | Tir horizontal (m/s) | Vitesse à 0,5 s (m/s) | Pointe observée (m/s) |
|---:|---:|---:|---:|---:|
| 20 | 0,794 | 17,77 | 2,00 | 5,78 |
| 40 | 0,736 | 21,79 | 2,57 | 6,99 |
| 60 | 0,723 | 25,35 | 3,07 | 8,06 |
| 80 | 0,700 | 28,44 | 3,50 | 8,99 |
| 95 | 0,688 | 30,46 | 3,78 | 9,59 |

La pointe de 9,59 m/s représente des attributs extrêmes. Elle n’est pas attribuée automatiquement à un U15. La trajectoire et la vitesse du joueur modifient la séparation mesurée. La distance cible calculée est une consigne de contact, distincte de l’écart effectivement mesuré.

## Résolutions appariées

Graine 481. Cinq niveaux, 3 000 contextes identiques par niveau, trois résolutions par contexte, soit 45 000 résolutions de première touche, passe et tir. Les conditions varient en pression, vitesse d’arrivée, angle, support, allure, distance et pied. La colonne couloir mesure une erreur latérale inférieure à 1,10 m. Elle ne modélise pas les défenseurs et ne doit pas être interprétée comme un taux réel de passes réussies.

| Niveau homogène | Consigne moyenne de touche (m) | Passes dans le couloir | Vitesse moyenne de frappe (m/s) |
|---:|---:|---:|---:|
| 20 | 1,187 | 54,6 % | 15,93 |
| 40 | 1,067 | 68,3 % | 20,25 |
| 60 | 0,969 | 80,2 % | 24,12 |
| 80 | 0,895 | 90,1 % | 27,52 |
| 95 | 0,853 | 95,1 % | 29,76 |

`tests/results.json` conserve les moyennes, variances de population, minima et maxima par grandeur et les réponses individuelles des 17 attributs. La sensibilité est testée à coefficients fixes. La robustesse à des changements simultanés de tous les coefficients n’est pas démontrée.

## Matchs simulés

160 graines à partir de 481 par cellule, soit 1 280 matchs. Chaque cellule garde les autres profils fixes. Le score de référence porte sur les deux équipes réunies. Le joueur fatigué a les mêmes bases que le confirmé avec 84 % de fatigue initiale.

| Format | Profil | Buts totaux / match | Tirs totaux / match | Buts du joueur / match | Note moyenne |
|---|---|---:|---:|---:|---:|
| 3 × 3 | Jeune débutant | 1,65 | 6,29 | 0,29 | 6,25 |
| 3 × 3 | Confirmé | 2,27 | 7,13 | 1,00 | 7,53 |
| 3 × 3 | Élite | 2,70 | 7,58 | 1,43 | 8,06 |
| 3 × 3 | Fatigué | 1,94 | 6,74 | 0,68 | 6,98 |
| 11 × 11 | Jeune débutant | 2,57 | 23,36 | 0,09 | 6,02 |
| 11 × 11 | Confirmé | 3,29 | 24,62 | 0,51 | 7,31 |
| 11 × 11 | Élite | 3,79 | 25,68 | 1,08 | 8,07 |
| 11 × 11 | Fatigué | 2,99 | 23,64 | 0,34 | 6,78 |

Une première calibration produisait plus de 110 tirs sur 90 minutes. La progression vers le but par passe et par conduite a été réduite sur grand terrain. La largeur de ligne et la distance de couverture ont été dissociées des valeurs du city. Les [statistiques UEFA 2023/24](https://www.uefa.com/uefachampionsleague/history/seasons/2024/statistics/) rapportent 375 buts sur 125 rencontres, soit 3 par match. C’est un repère de volume pour le football adulte de haut niveau, sans équivalence de distribution. Aucune base appariée de matchs U15 sur le terrain du city n’a été identifiée pour le 3 × 3.

À niveau homogène 60 sur 100 graines courtes par poste, notes moyennes BU 7,16, MC 7,00, DC 7,18 et GB 6,43. La note du gardien dépend des occasions subies et montre un écart important. Éviter les classements interpostes avec cette calibration. Les effets de profil ne sont pas un certificat d’équité compétitive.

## Progression

Six trajectoires sur 24 matchs chacune, avec notes contrôlées. Une note de 7,2 a donné +4 au contrôle, 9,5 a donné +8, 6 a donné +1 en passe, 5 a donné zéro en tir et un potentiel ramené de 78 à 77. Deux séries à 9 ont donné +7 en vitesse et +8 en passe. La vitesse de pointe calculée est passée de 7,45 à 7,81 m/s sur la série physique. Le vieillissement historique testé de 30 à 42 ans a fait passer le plafond de 7,05 à 6,40 m/s.

`tests/transfer.mjs` rejoue le même joueur avant et après 24 apparitions, en soumettant aussi une seconde fois chaque résultat. Le joueur a bien 24 matchs, sa passe passe de 28 à 36. L’erreur angulaire absolue d’une même passe jouée diminue de 0,03603 à 0,03239 rad. Parmi 80 graines de simulation, 29 premières actions de passe par état ont une erreur latérale moyenne de 0,474 à 0,437 m. Cette mesure relie la progression aux deux résolutions. Les résultats contrôlés ne prédisent pas le parcours d’un joueur particulier.
