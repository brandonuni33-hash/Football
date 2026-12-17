# Street to Pro · Chapitre 01 — Le city · V3

[Essayer la conduite à deux pieds](https://street-to-pro-appuis.vercel.app/) · [Jouer à la V3](https://street-to-pro-city-v3.vercel.app/) · [Jouer à la V2](https://street-to-pro-city-v2.vercel.app/) · [Ouvrir la V1](https://street-to-pro-city.vercel.app/) · [Commandes](COMMANDES.md) · [Rapport des tests et limites](V3.md) · [Captures](images/v3/)

![Match V3](images/v3/En-ligne.jpg)

Sur iPhone, ouvre le lien dans Safari. Le mode paysage laisse plus de place au jeu. **Commencer** suit la création à 14 ans, les cinq souvenirs, la conversation avec la mère et la rencontre avec Kemi et Rudhi. Dans les dialogues, touche une case, utilise les flèches ou balaie de droite à gauche. **Match rapide** ouvre directement le terrain. Le repère jaune désigne ton joueur. Les bleus attaquent à droite. Chaque camp aligne trois joueurs de champ et un gardien autonome. Le premier à trois buts gagne. Au bout de trois minutes de jeu effectif, le score est arrêté, égalité comprise.

![Match sur écran tactile](images/v3/WK-City.jpg)

Les choix de création et de souvenirs restent dans le stockage local du navigateur. La reprise se fait au début du souvenir ou de la scène en cours, puis au coup d’envoi. Aucun compte n’est nécessaire. Une partie en cours ne reprend pas à la seconde près après fermeture de la page.

## Architecture et sources

Le chapitre est isolé dans `web-chapter/` sur la branche `feature/stp-mobile-feel-v3`, issue du commit V2 `9b553f2`. La V2 part du commit `1c46dda` de la V1 sur `feature/stp-web-3d-chapter-one`. Les autres prototypes, la branche principale et la publication historique restent séparés. Le relevé a porté sur les branches disponibles, y compris les versions non fusionnées. Les fichiers utiles au chapitre ont fait l’objet d’une lecture ciblée. Cette revue ne constitue pas un audit ligne par ligne des quatre dépôts.

| Source | Décisions retenues |
| --- | --- |
| [Football](https://github.com/brandonuni33-hash/Football) | Les [données narratives](HISTOIRE.md), la charte et les [mécaniques du 3v3](SIMULATION.md) sont issues de branches différentes. Les tableaux du récit et les modules JavaScript de décision sont intégrés localement. |
| [STP-Football-Lab-clean](https://github.com/brandonuni33-hash/STP-Football-Lab-clean/blob/main/docs/GAMEPLAY_NORTH_STAR.md) | La première touche, la lecture et les appuis priment sur la vitesse. Le laboratoire Godot distingue notamment 1,80 et 4,60 m/s. La version web conserve l’échelle et les paramètres cohérents du 3v3 JavaScript pour les courses et la pression. Le ballon pèse 430 g avec une gravité de 9,81 m/s². |
| [RigLab-Agent](https://github.com/brandonuni33-hash/RigLab-Agent) | [Personnages](ACTEURS.md) originaux en GLB, 17 os, 19 clips animés et six coiffures. Le rig reprend la hiérarchie du laboratoire. |
| [STP_Unity_Lab](https://github.com/brandonuni33-hash/STP_Unity_Lab/tree/feat/raw-movement-lab-v1) | Le moteur de déplacement brut oriente les commandes dans le repère de la caméra. Cette logique est conservée avec une caméra latérale stable. Le stade de 105 × 68 m de la branche stadium ne correspond pas au terrain de quartier. |

La [caméra V2](https://github.com/brandonuni33-hash/Football/blob/main/docs/camera-prototype-v2.md) vise d’abord la balle. Le laboratoire V0.11 propose une vue oblique à 29°. Le suivi 3D combine ces essais avec un angle variable, une orientation horizontale fixe, un recul progressif et un recentrage sur le héros quand il conduit. Le radar conserve les huit positions lorsque les joueurs sortent du cadre. La vue de l’[environnement](CITY.md) et les animations sont indépendantes du moteur de jeu.

Le fond de couverture et les neuf vignettes constituent des illustrations générées pour ce chapitre. Les souvenirs d’origine servent aussi de fonds. Les dialogues sont présentés en trois cases. L’appartement est illustré. La caméra 3D prend le relais au city. L’épilogue est inédit. Les [licences des moteurs et polices](public/LICENCES.txt) sont incluses.

## Développement

Node 24 est la version utilisée pour la validation. Depuis ce répertoire, exécuter `npm ci`, puis `npm run dev`. La commande `npm run build` vérifie les types et produit `dist/`. Pour une prévisualisation locale, lancer `npm run preview`. Sur les systèmes sans Chromium compatible avec le paquet Linux, définir la variable CHROMIUM avec le chemin d’un exécutable local.

Le projet Vercel `street-to-pro-city-v3` reçoit le contenu statique de `dist/` à la racine du domaine. Le déploiement a été effectué directement avec les fichiers compilés. Un commit GitHub seul ne redéploie pas cette version.

