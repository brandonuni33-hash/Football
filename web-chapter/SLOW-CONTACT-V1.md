# Conduite lente : pied fort et appui opposé

Candidat du Dribble Lab, basé sur Locomotion V1 (6d6b375). Le mode sans ballon,
le rig et les animations sources d’Astra restent inchangés. Pour retrouver la
conduite précédente sur le même déploiement, ajouter `contact-lent=origine`.

Au sol, en possession, à faible vitesse et dans la zone de joystick testée,
le pied fort prépare un contact compact. Pour un virage progressif, le sens
de rotation du joystick aide à choisir l’intérieur ou l’extérieur avant que
le bassin ne se réoriente. La décision est verrouillée en début de préparation.
L’autre pied s’ancre ; aucun contact intentionnel n’est résolu tant qu’il
n’est pas l’appui signalé par le solveur. Les marges de contact existantes,
les collisions passives et le roulement indépendant ne changent pas. Les
rotations entretenues très rapides repassent par la séquence de pivot existante.

Le sprint, le Toucher fin, les frappes, les réceptions, les ateliers défensifs
et les variantes expérimentales du moteur de contact ne sont pas inclus dans
ce correctif.

```sh
npm run build
node tests/slow-contact-browser.mjs
node tests/lab-iphone-close-turns.mjs
node --import tsx --test tests/locomotion-engine.ts
node tests/locomotion-browser.mjs
```

La comparaison navigateur reproduit les courbes et crochets gauche/droite,
aux mêmes commandes, avec les deux pieds dominants. Ce n’est ni une mesure
de FPS iPhone, ni une validation des sensations sur téléphone physique.
