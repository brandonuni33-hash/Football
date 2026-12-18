# STP · Maîtrise du ballon · V1 expérimentale

## Essayer

Même build et même rig : choisir `/lab.html?maitrise=reference`, `?maitrise=directe` ou `?maitrise=options`. En haut du panneau : **A · Référence** (Mission 03), **B · Touches directes**, **C · Garde des options**. Le sélecteur conserve le replay et la caméra ; en jeu libre les modes se jouent au joystick. Les replays **Virage vif à 90°**, **Pas latéraux gauche / droite** et **Arrêt, puis départ 135°** couvrent des changements volontairement différents. Caméra jambes, 25 %, pas exact et journal de Mission 03 sont conservés.

**Comparaison sans ballon.** Joue un replay jusqu’à « Fin ». Dans **Options visuelles**, « Sans ballon · même vitesse » rejoue les consignes sans ballon, en utilisant le vecteur de déplacement du premier passage à chaque tick (vitesse ET trajectoire identiques). C’est un témoin de locomotion et d’appuis, pas un test de la vitesse naturelle du joueur sans ballon ; ne pas en déduire une assistance nulle.

## Deux leviers, deux variantes

- **B** : l’intention du pouce reprend plus vite la main sur le déplacement du corps quand la conduite historique essaie de rester dans l’ancien couloir du ballon. Au contact vérifié seulement, le dosage et la direction de la prochaine sortie se rapprochent d’une touche courte et lisible. Ce compromis peut faire partir le corps trop tôt sur une réorientation sévère.
- **C** : même famille d’aide, avec garde de portée qui l’atténue si la balle devient en retrait ou éloignée. Un frein léger ne touche qu’à la composante qui fermerait trop tôt la distance vers le ballon. Au moment d'une touche validée, on évalue plusieurs dosages et de petits écarts directionnels d’un maximum approximatif de 6° par rapport à la sortie déjà alignée ; on préfère les options qui laissent plusieurs directions encore plausibles. Les aides disparaissent progressivement vers la course/sprint.
- **Enveloppe** : repère du bassin, appui chargé/pied libre, vitesse, orientation, autorité d’intention et distance du prochain point plausible. Plusieurs sorties évaluées sur deux horizons courts et cinq suites de direction. C’est une estimation géométrique plane ; pas de garantie qu’un clip/IK ou un tacle donnera la suite exactement comme prévu. Le diagnostic peut afficher 0–5 sorties estimées, jamais une note de qualité ni une aide visuelle sur le terrain.
- **Pas d’aimantation** : le résolveur de Mission 02 reste l’unique écriture de l’impulsion assistée dans le nouveau chemin. Aucun repositionnement ni force d’attraction sur le ballon en jeu libre. Le replay pose un ballon au départ et isole le ballon hors du jeu dans le témoin sans ballon. Rien ne change pour F1, la réception orientée, les duels et le sprint analogique.

## Protocole avant promotion

```sh
npm run build
node --import tsx --test tests/ball-mastery.ts
STP_MASTERY_OUT=/tmp/maitrise.json STP_MASTERY_CAPTURE=/tmp/maitrise-captures node tests/ball-mastery-browser.mjs
```

Démarrage et deuxième consigne synchronisée après la première vraie touche du journal de gameplay (pas après un choc passif). Les cas couvrent droite/gauche, quatre niveaux du stick, virage ±90°, 45°, arrêt/reprise à 135°, et ligne droite. Mesurer distance du corps dans la direction commandée après 12 ticks, nombre de suites sans nouvelle touche avant la fin (différent d'une perte de possession ou d'un plan expiré), précision, et resynchronisation du pied. La distance parcourue tôt n'est pas une victoire si le corps part sans le ballon.

Sur téléphone : trois petits essais, ordre A/C puis C/A, mêmes réglages. Après chacune des deux versions, noter séparément : « Mon corps répond quand je décide ? » et « Est-ce que je peux repartir ailleurs sans que la balle soit collée ou perdue ? » Comparer ensuite B uniquement pour isoler d'où vient le gain de réactivité. Vérifier aussi la course et le sprint en dehors des replays. Les métriques navigateur ne valident pas les sensations iPhone.
