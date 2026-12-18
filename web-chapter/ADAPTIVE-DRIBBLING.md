# Street to Pro · Conduite adaptative V1
## Jouer et comparer
- Dans le **même Dribble Lab**, incliner le joystick progressivement ; maintien de **Toucher fin** à droite. Glisser ce pouce de **Toucher fin** vers **Sprint**, ou relâcher puis appuyer sur Sprint. Avec le clavier : flèches, R pour Toucher fin, Maj pour Sprint, F pour protéger, C pour ralentir.
- L’atelier **Contrôle orienté** garde ses propres entrées, la préparation et la vérification d’impact de la V6. La protection reste une commande distincte. La tenue noire est celle du runtime Astra déjà utilisé en V6.
- **Réglages** : paramètres temporaires en temps réel, réinitialisables. L’affichage technique indique les volumes jambes/chaussures/ballon, le pied d’appui, le dernier contact et les positions récentes du ballon. Il est désactivé par défaut. Les i/s mesurent les images réellement affichées, pas les pas de simulation.
- **Comparer à la V6** (ou suffixe `?dribble=v6`) : même rig, terrain et caméra ; logique adaptative désactivée. La branche de référence pointe toujours au commit `5ac769f2ec6410f05f4edd44b1d64982832a7ce8`. Elle reste indépendante.

## Contrats pour Astra
1. **Entrée** : `AdaptiveIntent.sample(dt, {x,z,fine,sprint,brake}, tuning, capability)`, un contrôleur par joueur (humain ou IA). Disque analogique normalisé dans le repère du terrain, dt en secondes. Appeler au pas fixe, réinitialiser lors d’un placement. `speed` est une cible, non la vitesse réelle ; intégrer l’accélération bornée et l’inertie, puis transmettre la vitesse mesurée aux animations. Les directions de déplacement et de prochaine touche sont distinctes.
2. **Animation** : le moteur actuel échantillonne les clips du Lab à une phase commune puis adapte la cadence et l’échelle de foulée (`motion.ts`). `CloseStep` ouvre le pied disponible en petit virage, puis la rotation du bassin et le contre-mouvement du torse suivent. `SupportLeg` mémorise la position **et l’orientation** d’un pied chargé en coordonnées terrain, déverrouille lors du déroulé ou hors portée, puis résout la jambe. Ce n’est ni du motion matching, ni un catalogue de dribbles. Retarget sur Astra, les colliders restent sur le rig de gameplay.
3. **Contacts** : `chooseBoot` lit position effective du ballon en repère du bassin, direction de sortie, appui chargé, préférence et dernier contact. La décision est déterministe. `softRelease` donne une vitesse de sortie (m/s), pas un point à atteindre. Le Lab vérifie la distance à la sphère et la normale de la surface sur la pose finale avant l’impulsion. Pas de correction de position du ballon hors initialisation d’un essai. Les volumes Rapier et la sphère CCD de la V5 restent actifs. L’impulsion volontaire n’est pas déclenchée par le simple rapprochement des joueurs.
4. **Réception** : `oriented-touch.ts` reste maître. Même séparation avant / côté / arrière et fenêtre autour de l’arrivée, mêmes tests de réception. Ne pas appliquer `softRelease` à une réception.
5. **Attributs** : `dribbleCapability(attributes, otherFoot)` lit les clés existantes `controle`, `dribble`, `vitesse` (0–100), plus une éventuelle compétence effective du pied secondaire fournie par le moteur appelant. Aucune nouvelle statistique de carrière. `controle` module la retenue, `dribble` la disponibilité des appuis, `vitesse` le plafond. La charge instantanée du pied et la vitesse restent physiques/situationnelles. Le Lab utilise un profil de référence ; aucun branchement au personnage de carrière ni à l’IA principale n’est déployé. Les autres attributs d’Astra pourront alimenter le calcul de charge, de précision et de disponibilité sans modifier le format de la sauvegarde.
6. **Paramètres** : `adaptiveDefaults` et ses entrées sont explicites ; ne pas réutiliser les valeurs de curseurs comme attributs RPG. Les réglages de roulement, frottement et rebond n’agissent que sur le Lab. L’affichage technique alloue ses maillages à l’activation et ne calcule aucun tracé lorsqu’il est masqué.
 
## Validation à reproduire
```sh
npm ci
npm run build
node --import tsx --test tests/adaptive-dribble.ts tests/limb-colliders.ts tests/oriented-timing.ts
HOME=/tmp node tests/adaptive-dribble.mjs
HOME=/tmp SKIP_CAPTURES=1 node tests/dribble-lab.mjs
HOME=/tmp node tests/oriented-touch.mjs
HOME=/tmp node tests/dribble-mobile-ux.mjs
```
Le test de conduite existant rejoue les scénarios exacts en mode V6 : notamment le pied fort systématiquement privilégié sur l’axe, critère qui n’est pas un invariant de la nouvelle sélection. Les tests de la nouvelle conduite vérifient les petits pas, la transition et les deux côtés avec le rig Astra, les contacts géométriques, les arrêts/redémarrages et les renversements de direction. Les réceptions ont une suite séparée. Les traces navigateur ne sont pas un test sur iPhone.

## Limites de cette V1
- Les entrées et contacts se testent au navigateur, pas la sensation en main ni la fluidité thermique. La cible 60 i/s est à mesurer sur téléphone réel. Aucune nouvelle texture ou bibliothèque d’animation à télécharger.
- Intérieur, extérieur, cou-de-pied et semelle ont des surfaces distinctes. Pas de geste de pointe dédié dans ce premier profil.
- La géométrie des colliders suit le rig de gameplay et non tous les contours de la chaussure d’Astra ; la flexion de la chaussure et les glissés au déverrouillage restent à peaufiner sur de vrais extraits.
- Les distances sont des cibles de réglage, pas des rails. Un ballon déjà lancé hors de portée doit être rattrapé ; le moteur ne l’aimante jamais. Pas de garantie de conserver la balle après une décision tardive ou un angle extrême.
- Motion matching écarté pour cette passe : il manque une base de clips de micro-appuis et pivots annotée sur plusieurs vitesses, orientations et pieds chargés. Préférer des clips d’appui courts d’Astra et l’IK déjà branchée avant d’évaluer une base de recherche de poses.

Références : [Epic · Pose Warping](https://dev.epicgames.com/documentation/unreal-engine/pose-warping-in-unreal-engine), [Epic · Game Animation Sample](https://dev.epicgames.com/documentation/en-us/unreal-engine/game-animation-sample-project-in-unreal-engine), [Rapier · paramètres et CCD](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/#continuous-collision-detection).

### A/B reproductible
Émulation paysage Chromium, entrées identiques, simulation 60 Hz. Le joystick
à 14,8 % pendant 35 pas (0,58 s), avec Toucher fin sur la nouvelle version, donne
**5,8 cm** de déplacement contre **31,2 cm** en V6. Avec les deux petits
changements latéraux successifs du scénario, le ballon sort de **+13,5 cm** puis
**−14 cm** sur l’axe latéral ; le test observe l’intérieur et l’extérieur du
pied. Sur le scénario à 180°, la semelle fait partie des contacts vérifiés.
Le sprint seul garde dans cet essai les mêmes **5,5 m/s** et le même écart maximal
**0,82 m** qu'en V6. Ces écarts sont mesurés entre le centre du joueur et la
balle, pas depuis la chaussure. Les **38 touches intentionnelles** dans cette
suite adaptative ont un écart maximal de **12 mm** au point d’impact attendu.

## V1.1 · Battement des appuis et semelle volontaire
- Maintenir **Toucher fin** sans bouger le joystick (R ou F1 au clavier).
  À proximité du ballon, le pied disponible se lève et revient rapidement ; l'autre
  reste en appui. Le bassin transfère la charge, les épaules et les bras
  contrebalancent sans faire avancer le joueur. Pas de course automatique vers la
  balle. Une direction au stick ou le Sprint reprennent la main immédiatement.
- Au neutre et avec **Freiner**, aucune semelle automatique en conduite libre.
  La semelle en conduite demande **Toucher fin + un vrai retrait du stick** ;
  les réceptions en retrait de l'atelier gardent leur fonctionnement.
- Si un ballon arrive vite sur les jambes, la préparation replante les pieds
  et laisse le contact au moteur physique. Le ballon et les six volumes solides
  gardent leur fonctionnement, sans force d’attraction.
- Comparaison : **Réglages → Appuis V1** (ou `?appuis=v1`).
  Tests : `HOME=/tmp node tests/fine-appuis.mjs` et
  `HOME=/tmp node tests/adaptive-dribble.mjs`.

## V1.2 · Dissociation corps / ballon
- Maintenir **Toucher fin** (F1 ou R au clavier) : suspend immédiatement toute
  touche intentionnelle du joueur et la préparation associée. Le joystick
  commande le corps, sans récupération ou correction de trajectoire vers
  la balle. Le ballon garde son roulage, son inertie et ses collisions Rapier.
  **Sprint** n'annule pas cette règle si les deux boutons sont maintenus.
- À la course, les foulées restent proportionnelles à la vitesse mesurée.
  Le déplacement latéral charge une jambe, puis entraîne un contre-mouvement
  des épaules. Pas de micro-appuis sur place tant que le joueur court. Au
  neutre et à proximité du ballon, on retrouve la position d'attente V1.1.
- Au relâchement, les contacts sont à nouveau possibles au pas fixe suivant.
  Une fenêtre de reprise de 320 ms privilégie un pied accessible selon
  l'angle, l'appui et la vitesse, sans contraindre le trajet du joueur ou du
  ballon. Une impulsion n'est donnée que si la pose atteint effectivement
  la surface. Ni collecte forcée, ni semelle automatique lors de la reprise.
- **Réglages** : allure et cadence corps libre, transfert de poids, et réponse
  du corps ; comparaison **V1.1** (`?body=v1.1`). Le bouton du temps alterne
  **1× / 0,5× / 0,25×** sans modifier le pas fixe ni ralentir les entrées.
- Pour Astra : `BodyBallDissociation` ne lit pas le ballon. Appeler avec
  l'intention normalisée et la vitesse avérée ; utiliser `held` pour interdire
  l'impulsion, la collecte et l'appel IK de touche, `pose` pour le rendu.
  `restart` est une préférence de planificateur, pas une permission de
  contact à distance ; `landedTouch()` ne s'appelle qu'après contact validé.
  Les collisions de l'équipe adverse et l'atelier réception ne sont pas modifiés.
- Rejouer : `HOME=/tmp node tests/body-ball-dissociation.mjs`, puis
  `node --import tsx --test tests/body-ball-dissociation.ts`.
  La suite couvre les cinq enchaînements, les vraies entrées multitouch,
  la comparaison F1 pressé/relâché sur un ballon non touché et la trajectoire
  identique du corps à différents emplacements du ballon. Capteurs de collision
  et suite de réceptions restent testés séparément. Pas de validation physique
  sur téléphone ni d'objectif d'i/s annoncé comme atteint.

## V1.3 · Micro-appuis verticaux
- Sous **Toucher fin** seul, les chevilles montent d'environ **4,7 cm** et
  reviennent au même point au sol. Le pied qui supporte le poids garde sa
  position et son orientation dans le repère du terrain. Le bassin descend
  légèrement et charge la jambe au sol ; les épaules équilibrent le mouvement.
  Les clips de conduite ne se superposent plus à ce geste.
- Inclinaison du stick (après son filtrage) : **0–10 %** sur place,
  **10–35 %** petits pas dans la direction du pouce, **35–60 %** fondu vers
  la marche/course, **60–100 %** locomotion dynamique sans micro-appuis
  forcés. Seuils et hauteur réglables. Le cycle se fond avec celui des clips
  sans redémarrage lorsqu'on change d'inclinaison.
- `VerticalAppuis` fournit deux cibles d'IK en coordonnées terrain et un
  poids de mélange, pas de vitesse ni d'impulsion de balle. Le filtre F1 de
  la V1.2, la physique Rapier, le contrôle orienté et le sprint ne sont pas
  remplacés. Cadence et positions s'appliquent indépendamment du ballon ;
  un ballon arrivant vite peut faire reposer les pieds avant le contact.
- Comparaison **Réglages → Comparer les appuis V1.2** et **Vue appuis** à
  **0,25×** pour observer les reprises. Tests d'abord sans balle dans la zone,
  puis avec le ballon, sur le personnage Astra : déplacements dans les cinq
  directions, guidage du pied chargé, fondu analogique et contacts physiques.
  `HOME=/tmp node tests/vertical-appuis.mjs`.

## V1.4 · Feinte d’épaule et sortie d’appui
- Maintenir **Toucher fin** et donner un bref coup de stick de côté ou en
  diagonale. L’épaule du côté annoncé descend et passe légèrement en avant ;
  l’autre bras équilibre. Un retour du stick vers l’autre côté interrompt
  le premier geste. Maintenir le même angle ne lance pas des feintes en boucle.
- Le retour inverse accélère brièvement la **fin de la pose** du pied, puis
  l'autre jambe se libère. L'appui chargé reste ancré, la phase n’est ni
  sautée ni remise à zéro. Le joueur reste maître de la direction et du
  relâchement. Aucun changement de la conduite ou de la physique du ballon.
- Réglages : **Amplitude de la feinte d’épaule**, **Vivacité de l’épaule**,
  et **Comparer la feinte V1.3** (`?feinte=v1.3`). Ralenti déjà disponible.
- `ShoulderFeint` lit le stick, le cap et la vitesse : elle renvoie une pose
  et une demande de libération courte. Ni le modeleur, ni ce module ne
  déplacent le joueur ou la balle. Dans le test A/B, la ligne d’épaules
  du modèle visible atteint environ **16° contre 2°** ; l’appui suivant se
  libère un pas de simulation plus tôt. Ce sont des mesures d'un scénario
  navigateur, pas une mesure de latence ou un test sur iPhone.
- Rejouer : `HOME=/tmp node tests/shoulder-feint.mjs`,
  `HOME=/tmp node tests/vertical-appuis.mjs`.

## V1.5 · Petits appuis en avançant et virages sous F1
- Le bassin prend son virage avec l'appui au lieu de prendre toute son avance
  sur la chaussure chargée. La prochaine repose utilise le cap prévu en fin
  de pas. Si les pieds sont restés mal placés à la fin du virage, le pied
  libre se replace **en l'air**, y compris lorsque le pouce revient au centre.
  Le pied porteur ne reçoit aucune téléportation sur le sol.
- En avançant doucement, les pieds se lèvent un peu plus et restent visibles
  plus longtemps pendant le petit pas. À 30 % de stick, l'écart de hauteur
  mesuré sur le modèle visible passe d'environ 4,7 à 6,8 cm. La levée au neutre,
  le retour à la foulée normale et le contrôle du ballon ne sont pas modifiés.
- La suite rejoue en 3D des directions et durées arrondies inspirées du
  scénario qui posait problème, puis repasse au neutre. Dans ces essais,
  le croisement des chevilles a disparu sur ce scénario avec et sans ballon.
  Le test de virages serrés et l'absence de touche automatique sous F1 sont
  également contrôlés. Le ressenti sur téléphone reste à éprouver.
- A/B : **Réglages → Comparer les virages V1.4** (`?virage=v1.4`).
  Tests : `HOME=/tmp node tests/turning-appuis.mjs`.

## V1.6 · Nouveau Yanis et stabilité à faible inclinaison
- Runtime de **Yanis, STP Humanoid Rig V1 d’Astra**, produit sur
  `feature/stp-humanoid-rig-v1@31864d22e7ace7d3f49a5b08f3f2c441bda6b0ae`.
  La copie chargée dans le lab conserve les 37 os, transformations et poids.
  256 références de géométrie et de liaison inversée vérifiées identiques.
  Les textures seules sont redimensionnées/compressées ; les dix clips
  d'inspection restent dans la livraison d'Astra. Runtime web : 3,43 Mo
  contre 9,04 Mo original. Le jeu n'écrase aucun fichier source d'Astra.
- Le transfert réutilise la base et la compensation de genou/avant-bras du
  pont d'Astra, après l'IK des chevilles. Le contact ballon et les six volumes
  solides restent sur le rig de simulation préexistant.
- À faible inclinaison, le bassin ne peut plus continuer à pivoter quand ce
  pivot ferme l'espace entre les chaussures. La prochaine repose libère
  ce pivot. Le pied chargé ne fuit pas pour éviter un chevauchement avec le
  ballon ; seul le pied en l'air peut corriger sa trajectoire. Les colliders
  gardent la dernière décision sur un choc réel.
- Couverture navigateur : 64 virages avec et sans ballon (16, 23, 33 et
  41 % de stick, huit angles dans les deux sens) et six circuits de joystick.
  Sur cette série, aucun croisement mesuré des chevilles/genoux en V1.6.
  La V1.5 ne croisait pas selon le seuil de cette série mais présentait
  **13 cas à moins de 7 cm d’écart latéral entre les chevilles visibles**,
  contre zéro après correctif. Ce test ne couvre pas tous les gestes possibles.
- **Réglages → Comparer à la V1.5** (`?yanis=v1.5`) réactive le rig historique
  et la pose de référence. `?guard=off` garde Yanis mais désactive le garde-fou
  pour isoler les deux changements. Contrôle : `HOME=/tmp node tests/yanis-footwork.mjs`.
  La fluidité et le ressenti sur iPhone physique restent à évaluer.

## V1.7 · Pivot sur place : la chaussure tourne en l’air
- Problème distinct du croisement : les deux pieds pouvaient garder leur
  ancien **cap** malgré des positions d'appui correctes. La V1.6 limitait
  l'écart des chevilles mais pas la torsion de la chaussure chargée.
- Le pas interpole maintenant l'orientation de son pied **uniquement
  pendant qu'il est levé**, puis conserve ce cap au sol. Le bassin ne peut
  pas continuer à tourner au-delà du budget du pied porteur : la repose
  suivante lui donne un nouvel appui. Pas de « 360 » exécuté en tordant les
  chevilles contre deux chaussures fixes. Pas de changement de rig ou de
  commande de ballon.
- Contrôle A/B sur les **chaussures visibles** de Yanis et non seulement
  sur le cap du bassin : tours de joystick dans les deux sens, à trois
  inclinaisons, avec et sans ballon, et changements par quarts de tour.
  Comparer via **Réglages → Comparer les pivots V1.6** (`?pivot=v1.6`).
  `HOME=/tmp node tests/pivot-on-boots.mjs`.

## Lab Football V2 · Conduite, frappes, défense et aérien
- **Conduite** : dès une faible inclinaison, une impulsion horizontale
  bornée rapproche le ballon de la poche de conduite du pied fort et lui
  transmet la vitesse du joueur. L'effet retombe progressivement à zéro
  à 56 % de stick (normalisé) ; aucune position de balle n'est écrite.
  Si le ballon est trop loin, passe vite ou est dans les airs, l'aide ne
  l'attrape pas. Neutralité et *Toucher fin* n'appliquent aucune attraction.
  L'aide est coupée en sprint, au freinage, pendant un service et en défense.
- **Ateliers → Tirs et passes** : sélectionner la variante, puis viser au
  stick ou glisser sur le bouton. Frappe simple, ras de terre, enroulé,
  enroulé au sol, extérieur, extérieur au sol. Passe normale ou extérieure.
  Un tir ou une passe déclenche un appui puis un impact vérifié au pied ;
  les styles ne posent ni ne déplacent le ballon. La hauteur et la courbe
  sont distinctes : un enroulé au sol peut courber sans levée notable.
- **Ateliers → Défense** : maintenir Crabe en bougeant le stick. Tacle debout
  et glissé ont des fenêtres et des récupérations distinctes. Intercepter ou
  tenir Crabe devant une passe basse qui arrive dans la zone accessible.
  **Lancer une passe** permet de répéter ; **1 contre 1** permet de contenir
  un adversaire qui avance balle au pied. Seul un contact validé envoie une
  impulsion. Prototype : pas d'arbitrage, faute ou tacle de dernier défenseur
  modélisé ; ne pas juger la pose du glissé comme une animation finale.
- **Ateliers → Jeu aérien** : choisir hauteur du service et surface d’amorti.
  **Lever le ballon**, puis presser **Tête** (dirigée) ou **Amortir**.
  Le solveur vérifie le passage à portée de la surface posée en 3D ; poitrine,
  genou, tête produisent des vitesses de sortie différentes. Première version
  sur place : sauts, duels aériens, animation finale et gardien restent hors de
  ce laboratoire.
- **Rejouer les tests** : `HOME=/tmp node tests/lab-actions.mjs`,
  `node --import tsx --test tests/lab-defense.ts tests/lab-aerial.ts`.
  La V1.7 reste accessible (`?drills=v1.7`) pour isoler l'aide au pied fort.
  Le jeu principal et la branche d'Astra ne changent pas.

## V2.1 – Fluidité de l’atelier

- Le clavier et les commandes tactiles sont lus au pas physique (60 Hz), et non par rafraîchissement. Une pression entre deux pas attend le prochain pas ; elle n’est pas répétée si plusieurs pas rattrapent un retard. Forces, contacts, paramètres et animations existantes restent inchangés.
- La caméra suit la position interpolée, anticipe légèrement la vitesse en vue libre et lisse la hauteur de visée. Pas d’anticipation en vue appuis, réception ou duel. L’ombre du ballon s’élargit et s’atténue en l’air : elle ne change pas la physique.
- En Auto/Fluide, ajuste la résolution graduellement selon deux fenêtres de ralentissement, sans forcer une cadence de rendu à 30 i/s. La remontée attend cinq fenêtres stables. Net garde sa résolution. Les changements de taille réallouent le tampon une fois et le HUD de conduite se rafraîchit à ~10 Hz, sans ralentir la simulation.
- Comparaison directe : `?fluidite=v2` restitue l’ancien rendu, l’ancienne boucle de lecture des entrées et le HUD d’origine.
- Tests ciblés : `node --import tsx --test tests/lab-pacing.ts` ; ateliers, pivot et réception via les tests navigateur habituels. Les mesures d’un navigateur émulé ne sont pas un benchmark d’iPhone.

## Yanis Studio 05 — aperçu de l’intégration Astra

- Export du dernier fichier Studio 05 avec le rig V2/V2.1 et sa passe de mouvement. Banque comparée à Frappe 04 : mêmes courbes enregistrées, mêmes neuf clips sélectionnés et même GLB de jeu octet pour octet. Aucune action dédiée « Contrôle 05 » ni passe nouvelle enregistrée dans ce .blend ; le Lab conserve ces gestes.
- Neuf couches visuelles disponibles : course libre/inclinée, conduite serrée, relance, micro-appuis, deux pivots, feinte et frappe. On échantillonne les rotations du buste et des bras, ainsi que l’avant-pied, en raccord avec les actions du Lab. Le banc joue ses plans, la position du corps et les appuis de contact du Lab restent autoritaires. Cette intégration n’écrase pas les jambes par un clip intégral.
- La frappe visuelle utilise l’impact de référence à l’image 43 (30 i/s), puis se recale sur le contact réel. Le personnage est exporté à un niveau de détail mobile : 66 397 triangles sur le GLB, 3 792 616 octets ; les vêtements, textures et le skinning restent ceux de la source, avec une géométrie allégée.
- Sources exportables depuis Blender : sélectionner l’armature + les maillages enfants pour le GLB statique (sans témoins), puis l’armature seule pour les actions, en appliquant les réglages de détail mobile sur une copie. `scripts/pack-astra-mobile.py` assemble les couches et allège les textures, après contrôle de la pose de référence de chaque os partagé.
- `?yanis=v1` permet de retrouver Yanis précédent avec la boucle fluide. Tests : `HOME=/tmp node tests/astra05.mjs`, puis ateliers, pivots, réception et cadence. Pas de mesure iPhone physique.

### Conduite serrée par contacts (Lab)
Le réglage par défaut remplace le rappel continu du ballon par un biais de
sélection du pied et une sortie courte au contact vérifié (surface, distance et
alignement). À faible inclinaison, le pied fort est préféré si atteignable ;
le pied opposé reste disponible si la balle est de son côté. La sortie ne
pointe pas vers le centre du joueur. Entre les touches, seules les forces
physiques existantes s'appliquent. Un retour du joystick opposé à la course ne
ramène pas le ballon : le plan se coupe si le ballon reste derrière la
direction demandée. Protection, réception, sprint et Toucher fin conservent
leurs règles. `?conduite=avant` sélectionne l'ancien modèle pour comparaison.

Test navigateur : `HOME=/tmp node tests/short-carry.mjs` (écarts, coupe 90°,
demi-tour, ballon qui s'éloigne, dissociation F1 et invariance du sprint).

En conduite serrée dans l'axe, le plan favorise la face extérieure du pied
lorsque le ballon est déjà du bon côté. Si le départ est centré, une courte
touche ouvre progressivement ce côté ; la sélection ne demande pas au pied
fort de croiser le corps pour atteindre une balle sur l'autre côté. La sortie
légèrement latérale ne s'applique qu'au moment du contact : pas d'assistance
entre deux touches. Un changement franc de direction reprend la géométrie
du crochet. `?conduite=contacts` retrouve la version sans rappel précédente.
`HOME=/tmp node tests/outside-carry.mjs` compare le décalage, le pied disponible
et les contacts par surface sur quatre inclinaisons.

### Présentation de la chaussure extérieure
La pointe pivote vers l'intérieur dès la préparation, avant que la cheville
rejoigne le ballon. Le bord extérieur s'incline légèrement pendant le passage
du pied ; le même quaternion sert à placer la zone physique de frappe. Le pied
porteur ne reçoit pas cette pose. Extérieur dans la foulée à allure de course
hors Sprint ; intérieur pour les coupes vers l'intérieur à portée et les petites
touches en protection. La largeur de conduite lente et les vitesses de
locomotion ne sont pas recalibrées. Comparaison `?cheville=avant`.
`HOME=/tmp node tests/outside-boot.mjs` mesure la rotation du pied visible avant
et à l'impact, les deux pieds, une course et des crochets intérieurs.

### Petits arcs et sprint
Sous 25 % d'inclinaison, le changement de direction analogique active une
courte fenêtre d'appuis bas. Un pied porteur conserve son appui pendant la
touche. Le ballon doit être à portée, les tentatives sont espacées, et la
surface est choisie par le sens de rotation relatif au pied disponible (on
choisit le pied côté ballon). Sans contact, le ballon ne change pas de
trajectoire sur commande. Pas d'interaction intentionnelle pendant Toucher
fin. Le sprint utilise également l'extérieur une fois le ballon sur son côté,
sans modifier la vitesse de course ni la puissance des poussées de sprint.

`?virage=avant` rétablit l'ancienne conduite pour comparaison.
`HOME=/tmp node tests/micro-turn-carry.mjs` couvre les arcs et cercles à très
faible inclinaison, les deux sens, les contacts, Toucher fin et le sprint.

Après une touche dans un petit arc, le pied frappeur vise une pose distincte
de l'appui porteur : côté extérieur du ballon pour un intérieur, côté appui
pour un extérieur. La pose est limitée par la largeur de la stance et fixée
dans le référentiel du terrain au contact. Si le placement ne paraît pas
accessible, on attend la prochaine fenêtre plutôt que de croiser les jambes.

### Porteur de balle et premier cercle
Le premier cercle donne la priorité à la conservation sans enclencher le
geste de protection. La simulation distingue le porteur effectif et un ballon
libre. Un joueur proche peut préparer une récupération, mais n'en prend le
contrôle qu'après un contact vérifié. Dans le cercle, la correction porte sur
le déplacement du joueur et la longueur de sa touche ; jamais sur une
attraction du ballon entre les touches. Un adversaire peut dépouiller le
porteur. Le gain décroît sur une petite transition après le seuil du premier cercle ;
le Sprint et les ateliers de réception n'en héritent pas. Sous Toucher fin, le
porteur peut se rapprocher légèrement du ballon sans préparer de touche. Seul
un contact physique de la chaussure produit une micro-poussée ; sa vitesse
ajoutée est bornée pour éviter un coup de pied involontaire. La cadence par
défaut est de 4 appuis/s, avec 3 appuis/s dans les Réglages.

La désignation d'un joueur qui va chercher un ballon libre en match collectif
reste distincte de l'attribution de la possession et n'est pas ajoutée au
moteur principal ici. `?possession=avant` compare le Lab précédent.
`HOME=/tmp node tests/near-possession.mjs` vérifie la première touche, les arcs,
la perte provoquée par l'adversaire et l'absence de rappel d'une balle libre.

Toucher fin, direction marquée : groupes de trois appuis vers la gauche ou
quatre vers la droite. L'alternance reste continue, sans réinitialiser
artificiellement le pied porteur. Le buste s'incline brièvement vers la sortie
à la fin du groupe, sans impulsion de déplacement ni action sur le ballon.

Toucher fin, mode actuel : la distance du **porteur** est contenue par ses
appuis et par sa vitesse, autour du ballon et du côté d'où il arrive. Le ballon
ne reçoit pas de poussée de conduite tant que le bouton est maintenu. Ses
collisions solides restent actives. Les appuis se posent un peu plus larges,
sans empêcher les feintes latérales. La reprise de conduite à la libération
exige un contact à portée. Le verrou se libère sur perte de possession, geste
hors du premier cercle, Sprint ou relâchement. `?f1=avant` compare l'ancien
Toucher fin et `HOME=/tmp node tests/fine-stand.mjs` vérifie maintien, stance,
déplacement latéral, reprise et perte lors d'un duel.

Toucher fin est déclenché par un tap. En mouvement, la fenêtre dure 2,4 s ;
rester appuyé ne la renouvelle pas. Un nouveau tap annule, et sur place le
maintien reste possible. L'appui porteur à l'entrée fixe le côté de sortie :
le droit prépare la gauche, le gauche prépare la droite. La prise de poids et
l'ouverture du buste annoncent le côté ; en Vue appuis une flèche le rappelle.
Si le joystick relance dans ce sens sur le dernier appui du groupe, la reprise
au pied ouvre une légère accélération pendant 0,16 s. Pas de relance ou
mauvais côté : pas de bonus. La durée de la fenêtre dépend des attributs
existants Contrôle et Dribble. Le contrôle renforcé vise le tout premier
déplacement analogique, de la petite zone neutre jusqu'à 22 %, avec une
transition brève avant la conduite libre actuelle.

`HOME=/tmp node tests/timed-fine.mjs` vérifie le tap tactile, la limite de
temps, le premier appui et l'activation du bonus après un vrai contact.

### Toucher fin : quatre appuis, conduite à la marche
- En déplacement, un tap lance une seule phrase, quatre poses au maximum : environ 1 s à 4 appuis/s, 1,33 s au réglage 3 appuis/s. Le bouton décompte les poses restantes, même lorsque la télémétrie est masquée en paysage. Un second tap annule ; sur place le maintien reste possible. Sprint et frein interrompent le mode.
- La première prise d’appui indique toujours le côté de sortie ; le bonus reste déclenché par un contact vérifié, jamais par le seul déplacement du joystick. Aucun contact volontaire pendant la phrase. La cadence borne la durée si l’allure mélange ou désactive les micro-appuis.
- À la marche, le pied attend que le ballon revienne à portée au lieu de recommencer pendant qu’il s’écarte. La foulée se raccourcit près du ballon et la poussée courte s’applique uniquement au contact. Ni déplacement forcé du ballon, ni modification du sprint. Comparaison de la marche : `?marche=avant`.
- Tests : `HOME=/tmp node tests/timed-fine.mjs`, `near-possession.mjs`, `fine-stand.mjs`, `oriented-touch.mjs`. Profil tactile Chromium, pas un test sur iPhone physique.

### Premier cercle : porteur, ballon et pied fort
- Le petit anneau fixe représente la zone normalisée jusqu’à 22 % de la course du point mobile ; l’assistance décroît sur les 2,5 points suivants. La conduite libre hors de la zone et le sprint restent indépendants.
- La commande dirige la touche et la prochaine foulée. Le corps ajuste sa vitesse au roulement et garde le ballon à portée. Sur un demi-tour complet, le joueur ouvre un passage à côté du ballon plutôt que de le faire passer dans l’appui.
- Le pied fort est privilégié à la marche, intérieur ou extérieur. L’autre pied reste disponible quand seul lui peut toucher sans croiser. Le pied opposé prend l’appui pendant le contact. Le biais baisse avec la compétence de l’autre pied (interface existante, pas de nouveau ratio forcé).
- Aucune mise à jour de la position de la balle pendant cette conduite. L’impulsion exige un vrai alignement de la surface de chaussure ; le CCD du ballon et les colliders de jambes restent actifs. Aucun effet de protection contre un adversaire.
- Comparaison : `?liaison=avant`. `tests/connected-carry.mjs` vérifie 20 trajets, les deux pieds forts, la zone libre et trois tirs dirigés sur une chaussure immobile. Mesures Chromium, pas iPhone physique.

### Caméra ballon, Toucher fin en course et contact visible
- Le ballon pilote la caméra (position interpolée, décalage amorti, léger regard vers sa trajectoire). La caméra tient compte du porteur proche sans lui donner le contrôle du cadre. L’atelier isolé de contrôle orienté conserve son cadrage fixe de comparaison.
- Sans Sprint, la vitesse se cale sur le roulement lorsque le porteur risque de dépasser un ballon proche. Toucher fin mémorise la direction d’entrée, garde le ballon devant et enchaîne quatre appuis avant de rendre la conduite ou de récompenser une relance au contact. Si le ballon est réellement hors de portée, aucune récupération automatique.
- Le pied proche non engagé utilise davantage le balayage physique du collider. Au rendu, une correction limitée de l’IK du modèle Astra évite que les extrémités de ses crampons recouvrent le ballon bien que le collider ait déjà résolu le contact. Elle ne modifie ni le ballon, ni l’impulsion, ni le squelette simulé.
- Indice de vitesse sur la périphérie seulement, plafonné à 0,054 d’opacité du calque ; aucun filtre plein écran, aucun effet avec la préférence de mouvement réduit.
- `tests/ball-first-fine.mjs` compare le rendu et les trajectoires avec `?suivi=avant`. Les mesures de visibilité portent sur 25 poses échantillonnées des extrémités de chaussure, pas sur tous les sommets ni sur un appareil iOS physique.

### Sprint analogique et profil mobile

Le bouton Sprint disparaît dans le Lab par défaut. En conduite et finition tactiles, maintien du stick à **94 %** pendant 7 pas de simulation (environ **117 ms**) pour sprinter ; la course reprend sous **86 %**, au relâchement, au frein ou en protection. Toucher fin ne déclenche pas accidentellement un sprint pendant sa préparation. Maj reste disponible sur clavier pour les essais desktop. Les ateliers défense et aérien n'obtiennent pas de sprint automatique. Comparaison : `?sprint=bouton`.

Le profil Auto sur écran tactile réduit le nombre de pixels du rendu (ratio de 1 à 0,87 avant adaptation), retire le flou d'arrière-plan des statistiques et simplifie l'effet de vitesse. Le budget baisse plus tôt si les images arrivent irrégulièrement. Le rendu mobile évite le double travail à cadence 120 Hz ; la simulation et les contacts restent à 60 étapes/seconde. Comparaison : `?fps=avant`. Les tests à cadence simulée en navigateur vérifient le rendu prévu et l'horloge physique, pas les performances sur un iPhone réel.

### Zone tactile flottante et travail par image

En paysage tactile, le joystick prend comme zéro le point de contact dans une zone agrandie ; la première pression seule ne fait pas bouger le joueur. La course du pouce est de 43 % du diamètre affiché, contre 34 % auparavant, et s'adapte lorsque le geste bute contre le bord de l'écran. Direction et amplitude restent indépendantes. Le petit cercle garde son seuil normalisé. La vitesse de sprint monte progressivement après le seuil ; le léger recul de la caméra dépend de la vitesse mesurée et ne change ni l'orientation ni les contacts. Comparaison : `?joystick=fixe`.

Les matrices de collision déjà calculées sont réutilisées, au lieu de reparcourir le squelette un deuxième coup. Le rig visible ne fait plus une mise à jour complète avec l'ancienne pose avant de poser les jambes ; les corrections chaussure et sol sont conservées. `?diag=1` affiche séparément la fréquence des rappels d'écran, les images soumises et les coûts CPU au 95e percentile. Ce dernier chiffre n'inclut pas le coût GPU qui s'exécute en parallèle. Si l'écran remet seulement environ 30 rappels/s même en profil léger, comparer hors mode économie d'énergie avant d'en conclure que le moteur ne tient pas 60.

### Retour à la cadence de rendu d'origine

La cadence recommandée du Lab remet une image à chaque rappel d'affichage, comme dans la version fluide `f367187`. Le filtre mobile récent sautait une image sur deux sur certaines fréquences rapides : avec 110 rappels en une seconde, le test reproduit 55 images affichées. Le même flux déclenche désormais 110 rendus, sans changer l'horloge physique. Le filtre reste accessible via `?cadence=avant` pour comparer sur le même appareil à graphismes et commandes strictement identiques. Ce test prouve la suppression du filtre, pas le débit réel obtenu sur Safari physique.

### Ne pas pixeliser le terrain sur un plateau régulier à 30

Dans la capture du navigateur embarqué iOS : « 30 i/s · écran 30 · étape 3,0 ms · rendu CPU 5,0 ms ». Ce relevé ne prouve pas une limitation de Safari (le GPU n'est pas mesuré), mais l'ancien mode Auto lisait 100 % d'images manquées et baissait la résolution jusqu'à 65 % du budget, même si les rappels à 30 étaient parfaitement réguliers. Le profil considère désormais l'intervalle réel et le temps passé sur le thread principal. Près de 30 Hz, régulièrement et avec de la marge CPU, il conserve la netteté ou la remonte par petits essais. Si les intervalles deviennent irréguliers ou le travail CPU monte, il baisse de nouveau la résolution. `?net=avant` remet l'ancienne réaction pour une comparaison à jeu et écran identiques. Aucun rig, contact, texture ou réglage de gameplay n'a changé.

### Premier cercle : priorité au pied fort

En conduite serrée, le joueur présente le ballon du côté du pied fort par un ajustement de l'orientation, sans déplacer directement le ballon ni remplacer l'intention du joystick. La touche avec le pied fort reste soumise à la portée réelle et à la surface demandée. Si une touche extérieure exigerait de croiser les jambes, l'autre pied reste disponible. L'effet s'estompe au bord du cercle ; feintes, réceptions et sprint ne prennent pas cette priorité. Le comparatif `?pied-fort=avant` remet la sélection précédente. Rejouer `node tests/lab-dominant-foot.mjs` après compilation pour comparer les deux pieds de référence, les contacts et les chevauchements.

### Profil de pied du Dribble Lab

Le bouton « Pied fort » fixe la latéralité. Le curseur « Pied faible » des réglages de conduite note l'aisance de l'autre pied de 1 à 99 ; il ne rend pas le joueur gaucher ou droitier. Les deux valeurs sont conservées dans le navigateur, indépendamment des attributs de vitesse ou de dribble. En conduite lente, une touche du pied faible n'est pas imposée pour alterner : elle reste une solution si la géométrie place le ballon hors de portée du pied fort. À note élevée, la sélection peut davantage tenir compte du pied déjà disponible. Ce profil du laboratoire ne modifie pas les sauvegardes de la carrière.

### Première touche en avançant

Dans le premier cercle, un appui vers l'avant libère une poussée minimale, au contact du pied, plutôt qu'une suite de petits effleurements. La vitesse d'entrée reste analogique. Avec une direction stable, le ballon bénéficie d'un temps de roulement avant le prochain appui ; un crochet ou une reprise n'attend pas cette fenêtre. Au-delà du premier cercle, la course et le sprint conservent leurs réglages. Le comparatif `?premiere-touche=avant` remet la poussée précédente sans changer les autres systèmes.
