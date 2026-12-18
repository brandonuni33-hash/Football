# Dribble Lab : première touche orientée, V3

La production publique actuelle est la référence A : branche contact-lab, commit
`80f5d7aac7ea08f074c3691d5525bd57925d0102`. Le bundle principal et le runtime
Rapier compilés localement ont les mêmes SHA-1 que ceux du déploiement public.
La V3 reste isolée sur la branche dédiée. Aucun changement dans le chapitre ou la carrière.

## Jouer

- Ouvrir le lab en paysage. **Contrôle orienté** ouvre l'atelier dans le même terrain.
- **Lancer la passe**, puis doser le joystick avant le contact. Neutre : amorti ;
  inclinaison légère : court ; pleine inclinaison : projeté. Les seuils de première
  touche reprennent le modèle historique 0,42 / 0,76, distinct de la future courbe de course.
- Le joystick est exprimé dans les axes de la caméra du lab. Tenir vers le côté ou en
  retrait pour changer la direction de sortie. **Protéger** à deux pouces garde le ballon
  plus proche. **1 contre 1** réutilise le défenseur actif.
- Les réglages permettent de changer l'origine, la vitesse / le rebond, le temps de
  préparation et la projection. **Conduite d'origine** applique le chemin historique au
  même service programmé, pour comparaison A/B. Fermer l'atelier rétablit le lab de conduite.
- Clavier : flèches ou déplacement existant, F pour protéger, C pour freiner.
  Aucun ajout de geste automatique quand on bouge le joystick en conduite libre.

## Architecture / intégration Astra

La première touche du prototype historique (paliers court, moyen, long, pression et stabilité
de l'intention) est adaptée aux mètres et secondes du terrain 3D dans `src/oriented-touch.ts`.
Ce module calcule une vitesse de sortie. Il ne possède aucune autorité sur le joueur ou le
ballon. Le laboratoire prépare le pied déjà animé ; l'impulsion Rapier n'est appliquée
qu'après le contrôle géométrique existant du pied, avec une limite de portée et de hauteur.
Aucun accrochage/placement du ballon pendant le jeu. Le service peut replacer le ballon
uniquement au départ d'un essai.

Paramètres d'entrée pour Astra : direction/magnitude, durée d'intention stable, orientation
par rapport au service, vitesse incidente, pression, équilibre, pied. La capacité technique
est une constante de laboratoire et l'équilibre une première approximation à partir du mouvement.
Brancher les capacités effectives et les vrais appuis d'Astra quand leurs contrats seront stables.
Pas de modification de son moteur. Les enchaînements passe/frappe en première intention,
la personnalisation complète du pad et le match libre sont des versions suivantes, non livrées ici.

## Vérification et déploiement

```sh
npm ci
npm run build
node tests/dribble-lab.mjs
node tests/oriented-touch.mjs
node tests/dribble-mobile-ux.mjs
```

- 23 scénarios de conduite comparés à la référence : mêmes états de simulation et mêmes cycles de roulement.
- 12 réceptions avec géométrie de contact vérifiée ; émulation Chromium paysage.
- Test multitouch navigateur : joystick et protection simultanés, puis annulation des deux
  commandes. Vérification du panneau, du duel et de l'A/B.
- Aucun test sur un iPhone physique. Les mesures d'affichage en Chromium avec WebGL logiciel
  ne sont pas un benchmark mobile. La fréquence d'affichage physique, le confort sur plusieurs
  minutes, la latence bout en bout et les gestes accidentels exigent une session réelle.

Contenu statique précompilé. Tests et réglages locaux avant lancement. Réutiliser les fichiers
identiques par SHA-1 ; créer une seule prévisualisation Vercel du projet existant après validation.
Ne pas promouvoir la prévisualisation ni modifier les domaines de production.

## Correctif V3 : réception compacte

- À la réception de l’atelier, le joueur prend son appui sans avancer sur la balle.
  Le pied n’est pas guidé au-delà de son rayon de préparation ; le contact est
  vérifié à moins de 37 cm du centre du joueur, sans déplacer le ballon par script.
- Joystick neutre : absorbe le service sans pousser. Si le service est mal maîtrisé,
  il peut rester de la vitesse incidente. Une touche latérale revendique l’axe
  demandé ; une demande suffisamment préparée vers l’arrière roule le ballon sous
  la semelle quand la balle est au sol. Une demande tardive peut produire un
  simple retrait sans semelle plutôt que de rejouer le geste à contretemps.
- Le cadrage reste stable pendant l’atelier. L’interpolation conserve le dernier
  état de chaque pas physique et les ombres de pieds suivent le squelette affiché.
  Ces changements ciblent les à-coups visibles ; ils ne constituent pas une
  validation du framerate sur iPhone.
- Les contrôles automatisés vérifient l’absence d’avancée au neutre, la proximité
  du ballon 300 ms plus tard, la stabilité de la caméra dans ce scénario,
  les deux sorties latérales et un contact sous semelle en retrait.

## V4 : orientation continue et charge mobile

- Le joystick commande toujours la trajectoire dans les axes de la caméra.
  Le buste reçoit une direction circulaire continue, avec une accélération
  angulaire bornée, un amortissement à la sortie du virage et une légère
  anticipation. Le passage par -180° ne réinitialise pas le corps.
  On garde le même rig, les mêmes surfaces de chaussures et la même
  validation du contact pied-ballon.
- **Auto** vise la meilleure cadence disponible avec une résolution adaptative.
  **Fluide** réduit la résolution interne, enlève les voitures au loin et
  remplace le ciel procédural, sans toucher à la physique ou aux commandes.
  **Net** privilégie le rendu graphique. L'indicateur i/s affiche les images
  effectivement rendues. En régime lent, Auto/Fluide limitent les images
  trop rapprochées et le rattrapage de simulation reste borné.
- L'ancienne animation du corps reste prête pour comparaison :
  ajouter `?locomotion=v3` à l'URL du lab (ou `&locomotion=v3` s'il y a déjà
  un paramètre). Le profil graphique reste indépendant.
- Régression : `node tests/dribble-steering.mjs` rejoue les mêmes commandes
  pour les deux variantes : cercle, demi-tour et slalom, à partir de la
  même scène. Il relève la rotation, les retours du buste et les contacts,
  puis compare les pixels et les triangles des profils graphiques.
- Les mesures sont celles d'un navigateur émulé avec un rendu logiciel.
  Les i/s d'un téléphone, la sensation des appuis et le rendu thermique
  après plusieurs minutes nécessitent un test sur appareil physique.

## V4.1 : retournement face/dos entre deux images

La capture iPhone montre un retournement de 180° entre deux images successives,
même à l’arrêt. À ne pas confondre avec la cadence d’affichage : la même capture
montre 29 i/s en Auto sur une partie de l’essai. L’orientation de l’acteur
était restaurée à partir d’un quaternion après le rendu. En ordre XYZ, au-delà
de 90° autour de Y, la conversion peut représenter le même cap à l’aide de deux
rotations X et Z à 180°. La mise à jour suivante ne changeait que Y : elle gardait
donc les deux autres rotations et retournait le corps. La racine utilise
désormais l’ordre YXZ et la mise à jour de cap remet explicitement X/Z à zéro.

`node tests/dribble-render-yaw.mjs` vérifie la conversion autour des seuils,
puis boucle de rendu + déplacements + arrêt dans quatre directions en portrait.
La V4.1 ne change pas la physique ni les réglages graphiques et ne promet pas
60 i/s sur un appareil non testé.

## V5 : collisions, timing et orientation

- Six colliders solides par personnage (chaussures, tibias, cuisses) et
  sphère CCD existante côté ballon. Les formes suivent le squelette animé,
  mais ne se poussent ni entre elles ni contre le sol. Les poses IK
  reconstruites ne comptent pas comme des frappes. Les vraies impulsions
  volontaires restent conditionnées par le contact pied-ballon.
- Le pied prépare le geste dans les ~120 dernières millisecondes prédites,
  sans l'amener vers un ballon encore éloigné. Le pied est contrôlé à l'impact,
  le transfert d'appui du bassin est orienté par la sortie choisie.
- La commande dans les ~32 ms du contact donne la sortie la plus maîtrisée
  à inclinaison identique. Un stick préparé trop tôt ou une réorientation
  tardive laisse la balle plus loin. Une réorientation tardive exige un
  second contact réel et n'est possible que tant que le ballon est à portée.
- Ordre des sorties à inclinaison et timing comparables : avant courte,
  côté plus loin, arrière nettement plus loin. Le joystick neutre reste un amorti.
  Le réglage Sortie latérale permet de comparer intérieur et extérieur du pied.
- La texture du ballon est procédurale : panneaux, coutures et relief léger,
  sans téléchargement supplémentaire.
- `node --import tsx --test tests/limb-colliders.ts tests/oriented-timing.ts`
  valide les contacts et les profils. Les tests navigateur vérifient ensuite
  la trajectoire, les deux surfaces latérales et les touches précoces/tardives.
- Aucun test de cette version sur appareil physique. Les mesures d'IPS de
  la V4 ne sont pas un benchmark de ce correctif.

## V6 : personnage Astra et petits appuis

- Personnage contrôlé : peau du runtime Astra
  `537e39b58e34b2c5fca7a4b2d27789f8f94c178b:performance/assets/STP-Runtime-V1.glb`.
  Géométrie, UV, rig et couleurs préservés ; textures et clip de revue allégés
  pour le navigateur. Pas de nouveau personnage ni de changement de la branche Astra.
- Le squelette du Lab reste celui qui valide les contacts et porte les colliders.
  La méthode de transfert d’Astra est réutilisée pour la peau. Les jambes visibles
  rapprochent leurs chevilles de celles du Lab par un calcul à deux segments ;
  l’orientation du pied est conservée. Ce n’est pas une garantie de tangence
  exacte entre deux chaussures de formes légèrement différentes.
- À petit stick et près du ballon, un changement franc prépare un pied, puis
  ouvre le bassin et laisse les épaules suivre avec retard. Le pied opposé
  reste sur le verrouillage d’appui existant. Une vraie touche garde la priorité
  sur le petit appui ; aucun déplacement forcé du ballon ne vient de l’animation.
- La règle de petits appuis est désactivée en accélération forte, sprint,
  réception et frein. Les courbes de vitesse du personnage restent les mêmes.
- Comparaison sans redéploiement : `?appuis=v5` pour l’animation précédente,
  `?skin=proxy` pour afficher le rig précédent à des fins de diagnostic.
- Contrôles : `node tests/dribble-close-appuis.mjs`, conduite, réception et
  ergonomie mobile. Vérifier le ressenti et les i/s sur un appareil physique.

### Repères

- [GDC / Activision : pilotage du pivot selon l’appui](https://www.activision.com/cdn/research/AndrewHoytGDC24_Presentation_ppt_Main_16-9.pdf#page=19).
- [Analyse biomécanique des changements de direction en football](https://pubmed.ncbi.nlm.nih.gov/33115317/).
- [Mouvement du bassin dans les contacts de l’intérieur du pied](https://www.jstage.jst.go.jp/article/biomechanisms/26/0/26_115/_article/-char/en).
