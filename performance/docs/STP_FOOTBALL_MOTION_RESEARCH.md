# Références de mouvement et droits

## Données effectivement analysées

Mesures dérivées de la [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/) via la conversion [CMU BVH](https://github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871). La CMU indique que son jeu de données est libre d’utilisation. Crédit CMU Graphics Lab, soutien NSF EIA-0196217. Les BVH bruts et les conversions tierces ne sont pas redistribués. Le code reprend les animations du projet et utilise les mesures comme repères temporels.

| Essai | Échantillons | Mesure |
|---|---:|---|
| data/009/09_01.bvh · course | 149 à environ 120 Hz | Deux pics de vitesse du pied droit aux indices 22 et 110, soit un cycle d’environ 733 ms |
| data/010/10_01.bvh · frappe | 802 à environ 120 Hz | Flexion droite de 83,75° au cadre 589 à 50,61° au pic de vitesse 599, soit 83 ms |

Reproduire avec `python rig/measure.py 09_01.bvh 10_01.bvh`, NumPy et SciPy. La cinématique directe cumule les rotations locales ZYX, la flexion provient des vecteurs cuisse et tibia, la vitesse de la dérivée de position de cheville. Les trois premiers échantillons de vitesse sont exclus pour éviter le saut depuis la pose de référence. Données dans `audit/cmu.json`. Le pic de vitesse ne prouve pas l’instant exact de l’impact. Deux essais ne fournissent ni une norme U15 ni une population de référence.

Une séquence de coup franc de [PaddleSports, football.gif](https://github.com/PaddlePaddle/PaddleSports/blob/85dd6b6ba2a1ffb273001cf94fa45ce763871db1/02-sports_where/2.1-2D_detection/2.1.3-human/Sports_Game_Tracker/README.assets/football.gif) a été examinée à quatre instants. L’appui décalé à côté du ballon, l’inclinaison du tronc à la sortie et l’accompagnement de la jambe ont servi à la revue. Aucun extrait audiovisuel intégré. Les droits de diffusion sportive restent distincts de la licence du dépôt.

## Choix de jeu et limites

- [Rotation pelvienne lors de frappes orientées](https://pubmed.ncbi.nlm.nih.gov/40328441/) et [cinématique de frappe chez les jeunes](https://pmc.ncbi.nlm.nih.gov/articles/PMC4234773/). Examiner le bassin, le tronc et l’appui avec le pied actif. Distinguer vitesse de sortie et précision. Le modèle garde un temps de préparation propre au geste.
- [Spécificité angulaire des changements de direction](https://pubmed.ncbi.nlm.nih.gov/42807273/). Le test balaie des directions espacées de 45°. Il reste à comparer indépendamment la perte de temps de chaque angle sur gazon.
- [FIFA Training Centre, Jacqueline Dünker](https://www.fifatrainingcentre.com/en/practice/elite-sessions/in-possession/duenker-passing-under-pressure.php). Anticipation, orientation et espace disponible motivent la fenêtre de préparation, la sortie latérale et la protection. Les coefficients de dribble, de résistance au contact et de lecture défensive restent des hypothèses de jeu.
- [Jeux réduits et jeunes joueurs](https://pmc.ncbi.nlm.nih.gov/articles/PMC13591903/), [saut et tête](https://ibrc.osu.edu/wp-content/uploads/2022/05/Lazzara-IBS-2022.pdf). Séparer formats, effort, phase de vol et reprise d’appui. La V1 ne valide pas les contraintes biomécaniques du contact entre joueurs.
- [Epic, motion matching](https://dev.epicgames.com/community/learning/tutorials/lwlG/unreal-engine-your-first-60-minutes-with-motion-matching), [EA SPORTS FC 25, gameplay](https://www.ea.com/fr/games/ea-sports-fc/fc-25/news/pitch-notes-fc-25-gameplay-deep-dive) et [manuel eFootball](https://img.konami.com/efootball/s/img/manual/efootball2023_ps5_en.pdf). Repères fonctionnels pour les transitions, le dosage et les décisions. Aucune extraction d’assets propriétaires et aucune affirmation d’équivalence avec leurs moteurs.

Les articles, vidéos et manuels sont cités pour consultation. Les droits des créations de Street to Pro restent à leurs titulaires. Three.js 0.180.0 sous MIT et Rapier 3D compat 0.19.3 sous Apache-2.0. Notices dans `licenses` et dans la page autonome.
