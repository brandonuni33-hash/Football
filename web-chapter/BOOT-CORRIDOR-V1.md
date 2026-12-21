# Conduite lente : poussée, couloir du pied et garde de collision

Aperçu A/B dans le Dribble Lab :
`lab.html?essai=45&roulement=deux-appuis&touche=franche&crochet=appui&appui-visuel=foulee&intention=complet&couloir=candidat&vue=feet`.
« Voir A » désactive uniquement ce candidat. Le jeu libre conserve les réglages
du replay. La version stable n'est pas modifiée.

* Contact : une impulsion supplémentaire, limitée à la portée du joueur,
  n'est appliquée qu'après un contact vérifié. Plus progressive près du
  centre du joystick, plus franche en conduite droite et moins forte en
  virage. Pas de modification de la friction ni de repositionnement du ballon.
* Appuis : les chevilles restent de leur côté pendant le pas de conduite.
  L'évitement de la sphère ne peut pas renvoyer le pied derrière l'autre.
  Si le ballon passe franchement du côté opposé, le pied disponible peut
  intervenir au lieu de forcer le pied fort à croiser.
* Collisions : test intermédiaire de la rotation autour d'un ballon proche
  pour ne pas se fier seulement aux poses de départ et d'arrivée de la
  chaussure ou de la jambe. On garde le déplacement borné des volumes
  Rapier et la détection continue du ballon.

Le réglage vise le sol en marche. Les toutes petites inclinaisons en dessous
de 20,5 %, le sprint, la réception, le duel, le toucher fin et le déplacement
sans ballon ne sont pas ciblés. Un premier essai plus agressif a détérioré le
virage à très faible inclinaison ; un autre a augmenté certains
chevauchements. Ils ne sont pas livrés.

Reproduction : `npm run build`, puis `node tests/lab-boot-corridor.mjs`,
`node tests/lab-boot-corridor-stress.mjs` et
`node tests/lab-boot-corridor-visual.mjs`. Les distances de roulement sont
des déplacements du ballon sur les huit pas qui suivent une touche. Les
chevauchements géométriques visibles et physiques sont comptés séparément.
Les tests transversaux placent d'abord le ballon à l'extérieur des volumes
et rejettent un état initial enfoncé. Aucun test de ressenti sur iPhone.

Résultats : à 27 % et 32 % de joystick, la médiane de roulement à 133 ms
gagne respectivement 3,5 et 2,9 cm. Sur 80 replays de marche (0,17–0,38),
77 images de chevilles croisées dans la référence, aucune dans le candidat ;
aucun ballon perdu. Les 36 mises à l'épreuve du ballon opposé ou transversal
et des crochets rapides donnent 33 → 7 images croisées. Sur ces mises à
l'épreuve, le plus grand chevauchement physique mesuré est de 0,35 mm dans
les deux variantes. Ce résultat ne prouve pas l'absence de traversée dans
toutes les situations. Les médianes de réponse au virage à 45° et 90° sont
inchangées dans cette série (trois pas simulés). La variation au pied faible
et la réaction à un nouveau virage restent à juger sur téléphone.
