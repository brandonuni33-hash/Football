# Marche d'abord : pas de nouvelle préparation si le ballon roule bien

Aperçu A/B dans le Dribble Lab. Même replay de conduite et de virage à 45°,
mêmes commandes et mêmes corrections visuelles de chaussure que la version
précédente. La commande « Voir A » désactive seulement la nouvelle logique.
La branche stable n'est pas modifiée.

* Au sol, en marche, après une vraie touche et sans nouvelle demande
  directionnelle, on projette le ballon et le joueur sur 140 ms. Le ballon
  reste prédictible même s'il s'arrête pendant la fenêtre. Si le ballon est
  encore roulant et à portée au prochain pas, on ne prépare pas une touche.
* Plus de longue poursuite du point de contact par la chaussure après la
  touche : la jambe revient plus vite vers son cycle de marche, sans modifier
  la marche sans ballon. La nouvelle logique ne s'applique pas en sprint,
  réception, toucher fin, duel, ni durant un virage demandé.
* Rapier, les colliders et les conditions du contact physique restent en
  place. Il n'y a pas de rappel du ballon, ni de force appliquée par le
  prédicteur. On ne verrouille pas le joystick durant la marche.

`npm run build && node tests/lab-walk-first.mjs && node tests/lab-walk-first-visual.mjs`

Le test compare des lignes droites et diagonales et 128 instants/angles de
virage par réglage (45°/90°, deux jambes dominantes, gauche et droite). Un
geste « actif » inclut sa préparation et son retour, et non le simple
roulement. Une préparation avortée est une préparation disparue sans
contact enregistré au pas suivant. Les diagnostics sont Chromium et ne
mesurent pas le ressenti sur iPhone.

Au contact droit déjà vérifié, le réglage peut ajouter jusqu'à 0,10 m/s
dans le bas de la plage de marche, pour ne pas trottiner derrière la balle.
La poussée reste bornée par la portée et ne s'applique pas en virage.

Mesures à 27 % et 32 %, deux pieds forts, ligne droite et diagonale :
le geste est actif sur environ 58 % des pas de simulation avant, 38 % après.
72 → 48 préparations, 12 → 0 abandons ; 61 → 52 contacts. À 32 %, la distance
parcourue baisse d'environ 7 %, et aucun scénario droit ne perd plus de 9 %.
Sur 128 virages, pas de possession perdue ; une sortie n'est pas résolue dans
la fenêtre de mesure par version. Médiane 45° inchangée à quatre pas, médiane
90° de six à quatre pas. Certains cas isolés sont toujours plus lents ;
ne pas conclure à une validation sur appareil.
