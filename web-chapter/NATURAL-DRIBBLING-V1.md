# STP · Mission 03 · Mouvement continu

## Tester le résultat

- `/lab.html?mouvement=1&replay=diagonal&vue=side` : candidat.
- `?mouvement=0` : A, moteur Contact Foundation de Mission 02. On réutilise le même replay et le même rig. `?mouvement=origine` est le comportement historique, pour une troisième comparaison.
- Tests visuels : lecture 100/50/25 %, pause, +1 image = un tick de 16,7 ms, quatre vues, plein écran sans interface (tap sur le terrain ou Échap pour ressortir), contacts facultatifs et export JSON. La surface du terrain rendue et le panneau de validation ne se recouvrent pas.
- Sans paramètre `mouvement`, les commandes et réglages historiques restent disponibles. Le bouton « Jeu libre » de l’aperçu rend le contrôle au joystick. Sprint au bord du joystick.

## Ce qui change, et ce qui ne change pas

Le profil Yanis v2.1 reste le même. Case couverte : conduite solo en possession, au sol, sans sprint, sans F1, à moins de 56 % de stick et 1,6 m/s. La couche torse/bras Astra est maintenant continue à faible vitesse, avec une modulation douce autour du contact ; les jambes restent pilotées par la locomotion et l’IK. La phase de foulée ne repart pas en arrière lors du calage sur le pied d’action dans cette zone. Le même état moteur est restaurable par un simple changement de paramètre. Le prototype ne déplace jamais le ballon pour le rapprocher.

Le masque visuel qui tombait à zéro à l’arrivée d’une touche, le recalage de phase, la stabilité de l’appui et la collision ne sont pas un seul défaut. Un essai avec transfert d’ancre entre deux branches d’IK et correction d’angle du premier extérieur a été retiré : davantage de glissement moyen et touche intentionnelle gauchère décalée de deux ticks. La stabilisation de l’appui chargé reste un chantier. Ne pas interpréter un angle du bassin ou la hauteur de la cheville comme une mesure de force d’appui.

## Reproduire et mesurer

```sh
npm ci
npm run build
STP_MOTION_OUT=/tmp/movement.json STP_MOTION_CAPTURE=/tmp/movement-shots \
  node --import tsx tests/natural-dribbling-browser.mjs
```

Le navigateur vérifie la même simulation au tick 20 en lecture 1×, 0,5×, 0,25× et pas exact ; cette identité n’implique pas que l’interpolation visuelle soit égale entre tous les rafraîchissements. Chaque décision d’impulsion est comparée au site d’appel du résolveur, pas simplement au nombre d’entrées du journal. Les collisions passives restent autorisées. La profondeur échantillonnée des colliders physiques est distincte du recouvrement d’une pose candidate avant les gardes ; aucun des deux ne constitue une preuve de balayage à vitesse quelconque. Les durées de pas sont locales Chromium/SwiftShader, pas un FPS iPhone.

## Suite avec Astra

1. **Conduite promenade, touche intérieure puis reprise** : un court clip par pied, l’autre pied porteur, faire passer le bassin sur l’appui sans casser les bras. Marqueurs poser/charge/pointe-décolle, fenêtre contact et fenêtre de reprise, surface et normale locales, géométrie de cuir validée sur Yanis v2.1.
2. **Départ diagonal par l’extérieur gaucher**, miroir vérifié. Transfert de charge au pied opposé avant présentation du bord externe, genou dans l’axe, courte reprise vers la diagonale. Fournir l’angle de chaussure et une plage de pose naturelle qui évite d’entrer dans la sphère, plutôt qu’une animation de coup de pied corrigée après coup.
3. **Virages lents en appui** à 45° puis 90°, sans contact imposé. Pivoter au déchargement, pas sur pied bloqué ; repères de transition après le contact et restrictions articulaires. Fiche du rig : axes, enveloppe semelle/cuir, ID clip/rig, pied libre et pied porteur. Aucun parcours de ballon stocké dans le clip.

Référence coaching : [FIFA Training Centre, Mastering ball control](https://www.fifatrainingcentre.com/en/practice/elite-sessions/in-possession/mastering-ball-control.php). Référence vidéo effectivement examinée : [Chelsea, Hazard vs Arsenal](https://www.chelseafc.com/en/video/every_angle_hazardgoalsmov), environ 5,3–8,3 s du premier angle, poursuite et accélération sans pose intermédiaire figée. L’angle ne permet pas de confirmer la surface du pied ni de calibrer une cadence de marche.
