# Gardiens du City

Le mode garde ses trois joueurs de champ par équipe et ajoute un gardien IA
de chaque côté. Le modèle Three.js et le ballon Rapier sont réutilisés ;
aucun changement dans le laboratoire libre ou dans les commandes du match.

Le gardien ferme son angle selon la position du ballon. Il lit ensuite sa
trajectoire réelle, avec un délai de réaction de 115 ms et une accélération
bornée. La pose ajuste les deux bras ; un ballon rapide doit traverser le
volume balayé par un gant ou atteindre le corps. Un ballon lent doit entrer
dans la zone des jambes. L'arrêt ne téléporte pas le ballon : une seule
impulsion le repousse, puis le jeu se poursuit. Le dernier contact du gardien
compte pour les remises en jeu. Les tirs suffisamment excentrés ou hauts
peuvent toujours rentrer.

Le City dispose ici d'arrêts debout et de déviations, pas de plongeons
complets, de prise à deux mains, ni de relances scriptées.

Tests après compilation :

    node --import tsx --test tests/city-keeper.ts
    node tests/city-keeper-browser.mjs
    node tests/city-browser.mjs
    node tests/city-touch-ergonomics.mjs

Le dernier passage complet depuis le Studio demande le build unifié
(`sh scripts/build-unified-studio.sh`). Les tests Playwright sont effectués
en navigateur et ne constituent pas une mesure sur iPhone physique.

## Commandes de soutien City
- Le bouton Passe garde son emplacement. Appel remplace Passe quand Kemi ou Rudhi possède la balle ; la touche est inactive sur un ballon libre. La décision de passer reste celle du porteur et dépend de la ligne de passe.
- En défense, tenir Pressing envoie un seul coéquipier disponible, le plus proche du porteur dans un rayon de 6,5 m. Course limitée à 0,9 s, récupération de 1,35 s ensuite, arrêt au relâchement ou si le porteur adverse perd la balle. Pas de tacle automatique, ni de bonus de collision. Le minimap entoure ce coéquipier ; Frein et Tacle continuent de contrôler Yanis.

## Course analogique City

Le joystick gauche conserve la conduite de précision et accélère progressivement à partir de 80 % de l'amplitude normalisée. L'activation interne du sprint continue à gouverner les règles de gestes et de conduite, mais ne déclenche plus de saut dans la vitesse demandée. Vitesse maximale de référence inchangée : 5,12 m/s. Le rythme des poses marche/trot/course vient du cycle des appuis ; les poses Astra libre et inclinée s'y superposent selon la vitesse réelle, sans redémarrage du cycle. Aucun changement de rig ou de physique du ballon.

- Courbe : `node --import tsx --test tests/city-movement-pace.ts`.
- Parcours tactile City : après compilation, `node tests/city-movement-browser.mjs`, ou définir `STP_VERIFY_URL` vers un aperçu autorisé. Ce test n'est pas une validation physique sur iPhone.

## Passe assistée et priorité directionnelle

Passe désigne Kemi ou Rudhi d'après la direction du joystick gauche ou du glissement sur le bouton. Le receveur est verrouillé dès la préparation et indiqué au départ du ballon. Il attaque sa trajectoire sans sélection automatique du joueur humain. Le ballon conserve sa physique libre et la passe reste interceptable. Sans visée, la sélection tient compte de l'orientation de Yanis et de la proximité du coéquipier.

La locomotion libre suit directement le joystick. Avec ballon, l'assistance d'approche ne peut plus imposer un déplacement opposé à l'intention. La correction conserve l'inertie, les appuis, la physique et la vitesse maximale du 3v3 précédent.

Tests : `node --import tsx --test tests/city-receiver-steering.ts`, puis `node tests/city-receiver-browser.mjs` après compilation.
