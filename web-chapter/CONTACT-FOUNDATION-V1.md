# STP · Ball Interaction Engine · Mission 02

Variante isolée du Dribble Lab. Base gelée `1e78e497a26331ec79f68fc3810bfc957540130c`. Ne pas promouvoir vers le Studio commun avant un A/B mobile réel.

## Démarrer

`npm ci`, `npm run build`, puis `npm run preview -- --host 0.0.0.0`.

- `/lab.html?contact-fondation=1&contact-vue=1` : prototype + panneau.
- `/lab.html?contact-fondation=0&contact-vue=1` : système de référence dans le même build, avec panneau.
- Sans paramètre, la politique de contact reste celle de la référence. Le paramètre `replay=offset13` sélectionne et lance un replay ; le bouton de comparaison recharge exactement le replay choisi. Le sélecteur du pied fort s’applique aux commandes libres. Le bouton de vitesse existant permet 1×, 0,5×, 0,25×.
- Vue contacts : jaune = appui, violet = surface de chaussure visible la plus proche, bleu = enveloppe du collider Rapier (affichage boîte, collision boîte arrondie), turquoise = point et normale canonique, vert = extrapolation courte, orange = impulsion. Les volumes sont des aides de lecture, pas une reconstruction du maillage.
- Un replay lance une commande au pas fixe chaque tick ; aucune lecture du temps mural pour choisir la direction. Le bouton « Journal JSON » exporte ID, tick, surface, pied, appui, type de preuve et impulsion en N·s. `physical` reflète le manifold de chaussure déjà renvoyé par Rapier pour ce pas. Le champ `visible` n’existe que lorsque l’image correspondante est échantillonnée avec la vue contacts active.

## Architecture, périmètre et limites

- **Repère canonique** : l’enveloppe cinématique et ses surfaces sont dérivées des mêmes os pied et des mêmes repères. Le rendu Yanis retargete ensuite cette pose, et fournit une mesure indépendante de la chaussure visible. Aucun déplacement de la balle depuis le rendu. Le maillage visible n’est pas devenu un collider.
- **SupportPlanner / TouchPlanner** : estiment la pose porteuse et sa stabilité ; proposent le pied et une courte interception, avec préférence au pied fort et repli contextuel. Les surfaces sont replanifiables avant engagement. Petite ouverture de cheville pour la première touche intérieure décalée ; la pose doit toujours atteindre la balle. Ce planner s’appuie encore sur la locomotion et les règles de possession présentes, il ne les remplace pas.
- **Résolveur** : requiert une preuve de proximité de forme à la pose prévue (tolérance de 10 mm) ou balayage relatif, en plus de la normale et de la fenêtre existantes. L’impulsion assistée est bornée et calculée comme un delta par rapport à la vitesse après l’étape Rapier. Une seule par identifiant de plan et par tick ; les contacts physiques passifs conservent leurs effets, y compris au tick suivant. Ce n’est ni un solveur de temps d’impact angulaire complet ni un mode sans pénétration garantie à haute vitesse.
- Périmètre : conduite solo, au sol, sans sprint, sans Toucher fin, en possession, sous 56 % de stick et 1,6 m/s. Le code historique reste responsable des autres modes, de la récupération non préparée et des contacts hors portée du prototype. Les cas pris par le nouveau résolveur sont comptés distinctement dans le journal. Aucune aimantation ni téléportation nouvelle pendant le jeu. Les fixtures de replay posent la balle au départ, comme dans la mission 01.
- Trois catégories à ne pas confondre : changement d’intention, contact projeté par la forme canonique (avec tolérance), contact physique retourné par le solveur Rapier. Tous peuvent avoir des ticks différents.

## Reproduire et observer

```sh
node --import tsx --test tests/contact-foundation.ts
npm run build
STP_CONTACT_RESULTS=/tmp/stp-contact.json STP_CAPTURE=/tmp/stp-contact-captures \
  node --import tsx tests/contact-foundation-browser.mjs
```

Le navigateur teste la référence et le prototype en Chromium/SwiftShader, profil iPhone 13 paysage. Les résultats incluent les trois replays historiques et les miroirs, les starts latéraux, une diagonale, les 45°/90°, l’arrêt et la reprise ; le test vérifie l’unicité des impulsions et les limites de réinitialisation. Si la capture est activée, le test pilote le lecteur à 1× et 0,25× et vérifie que le nombre de ticks joués change. Les timings JavaScript locaux des pas ne sont pas un benchmark FPS Safari.

## Demande de données à Astra

Livrer d’abord **première touche intérieure de marche**, variante à balle légèrement décalée et miroir gaucher, puis **deux poses d’extérieur en virage lent et de réorientation du pied d’appui 45°/90°**. Pour chaque clip : repère chaussure du STP Humanoid Rig v2.1 ; surfaces, point et normale miroir ; instants `plant`, `load`, `release`, `swing`, `contact-open/close` et `recover` ; plages de yaw et portée avant/arrière. À 0,25×, contrôler la stabilité du pied porteur, la flexion du genou, le bassin qui se transfère et un contact visible sans passer à travers la balle. Ne pas animer de position obligatoire du ballon et ne pas imposer le mouvement racine pendant l’entrée utilisateur.
